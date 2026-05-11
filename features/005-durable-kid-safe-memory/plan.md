# Plan: durable-kid-safe-memory — file-level tactical plan

**Feature ID:** 005-durable-kid-safe-memory
**Project:** 003-imaginary-friend
**Phase:** P — Plan (consumes `spec.md`, `research.md`, `intent.md`, `outline.md`, `CONTEXT.md`)
**Agent:** crispy-plan (autopilot)
**Touch zone:** `apps/mobile/**` only (single repo: `D:\Repos\imaginary-friend\`).
**Status:** Draft — ready for spec-review + code-review.
**Date:** 2026-05-10

> Slice boundaries (S1..S5) are **binding** per `outline.md §"Slice Map"`. Every "Forwarded to Plan" row from `intent.md §"Reviewer Findings"` is realised below as an explicit task or acceptance bullet (cross-referenced under `tasks.md §"Cross-slice gates"`). Single-mutator rule (`CONTEXT.md §6` / intent AD-10) is preserved: one SQLite connection, no worker threads.

---

## Pre-flight (T-000 series)

- **T-001** (S1, P1, parallel:false) — Run `npx expo install expo-crypto` inside `D:\Repos\imaginary-friend\apps\mobile\`. Verify the new entry appears in `apps/mobile/package.json` `dependencies` and that the root `pnpm-lock.yaml` is updated (single dep, no other version churn). Then run `pnpm -F imaginary-friend-mobile jest --listTests` to verify the existing 5 smoke tests still resolve under `jest-expo` and that no `SyntaxError: Unexpected token export` surfaces from `expo-crypto` or its transitives. **If** (and only if) such a SyntaxError surfaces, append the offending package name to `apps/mobile/jest.config.js` `transformIgnorePatterns` allow-block — and *only* that name. Default expectation: no `jest.config.js` edit needed. **Resolves intent gate high finding (`expo-crypto` install) + medium finding (`transformIgnorePatterns` conditional update).**

---

## Slice S1 — DB Foundation, Schema, UUID v7, Factory-Reset

> Realises intent AD-1 (singleton + WAL PRAGMAs), AD-2 (schema DDL only), AD-7 (programmatic `factoryReset` only — UI button deferred to S5), AD-8 (UUID v7 + `expo-crypto`), AD-10 (async-only). Maps to spec F-1, F-2, F-3, F-4, F-5, F-14 (deferred to S5), F-15.

### Files to create

| Path | Purpose |
|---|---|
| `apps/mobile/src/memory/db/index.ts` | Exports `getDb(): Promise<SQLiteDatabase>`, `closeDb(): Promise<void>`, `deleteDbForFactoryReset(): Promise<void>`. Process-wide singleton. PRAGMA bootstrap + `runMigrations(db)` call on first open. (F-1, F-2.) |
| `apps/mobile/src/memory/db/schema.ts` | DDL string constants for the four tables + FK constraints + composite/single indexes. Pure module — no I/O. (F-3, F-4, F-5.) |
| `apps/mobile/src/memory/db/migrations.ts` | Exports `runMigrations(db): Promise<void>` — reads `meta.db_schema_version`, writes `1` if absent, switches on version. Includes the literal source comment `// future migrations land here` verbatim. (F-2 step 4, forwarded low.) |
| `apps/mobile/src/memory/db/uuid.ts` | `uuidv7(): Promise<string>` — RFC 9562 v7 generator using `expo-crypto.getRandomBytesAsync(16)`. (AD-8 + R-5.) |
| `apps/mobile/src/memory/factory-reset/index.ts` | `factoryResetMemory(): Promise<void>` — `closeAsync` → `deleteDatabaseAsync('imaginary-friend.db')` → re-open via `getDb()` (which re-runs the bootstrap). Wraps failures in typed `MemoryStoreError("factory_reset_failed", cause)`. (F-15.) |
| `apps/mobile/src/memory/index.ts` (initial skeleton) | Re-exports only `getDb`, `closeDb`, `uuidv7`, and `factoryReset` (aliased from `factoryResetMemory` in the implementation file: `export { factoryResetMemory as factoryReset } from './factory-reset';`) at this slice. The `factoryReset` name matches the spec §5.B `MemoryStore` interface contract and AC-34 literal (per Plan-gate spec-review medium finding). Later slices extend the barrel. (Outline §S1 acceptance.) |
| `apps/mobile/src/memory/__tests__/db.test.ts` | DB-bootstrap + PRAGMA + table-existence + idempotency + FK cascade tests. |
| `apps/mobile/src/memory/__tests__/uuid.test.ts` | Per-bit RFC 9562 v7 conformance + monotonicity in a tight loop. |
| `apps/mobile/src/memory/__tests__/factory-reset.test.ts` | Round-trip write → reset → reopen → empty round-trip (AC-34 API-level). |

### Function signatures (pseudocode-level)

```ts
// apps/mobile/src/memory/db/uuid.ts
export async function uuidv7(): Promise<string>;
// (returns lowercased 8-4-4-4-12 hex; version nibble 7; variant bits 10)

// apps/mobile/src/memory/db/schema.ts
export const DDL_COMPANIONS: string;
export const DDL_CHILD_PROFILES: string;
export const DDL_MEMORY_SNIPPETS: string;
export const DDL_META: string;
export const DDL_INDEX_SNIPPETS_COMPANION_KIND_LAA: string; // (companion_id, kind, last_accessed_at)
export const DDL_INDEX_SNIPPETS_ACTIVITY_TAG: string;        // (activity_tag)
export const ALL_DDL: readonly string[]; // ordered for execAsync

// apps/mobile/src/memory/db/migrations.ts
export async function runMigrations(db: SQLiteDatabase): Promise<void>;
// reads meta.db_schema_version; writes 1 if absent; switch on version;
// // future migrations land here

// apps/mobile/src/memory/db/index.ts
export async function getDb(): Promise<SQLiteDatabase>;
// process-wide singleton; opens 'imaginary-friend.db' via openDatabaseAsync;
// runs PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA synchronous=NORMAL;
// runs ALL_DDL via execAsync; runs runMigrations(db);
// (S5 will add sweepExpiredFacts() invocation after migrations — AC-21)

export async function closeDb(): Promise<void>;
// invokes closeAsync on the cached handle; resets the singleton to undefined

export async function deleteDbForFactoryReset(): Promise<void>;
// requires closeDb() to have been called first; invokes deleteDatabaseAsync('imaginary-friend.db')

// apps/mobile/src/memory/factory-reset/index.ts
export async function factoryResetMemory(): Promise<void>;
// orchestrates: closeDb() → deleteDbForFactoryReset() → getDb() (re-bootstrap)
// wraps any thrown cause in MemoryStoreError('factory_reset_failed', cause)
```

### Schema DDL summary (per spec F-3/F-4/F-5; intent Data Model Summary)

- `companions(id TEXT PK, archetype TEXT NOT NULL CHECK(...), display_name TEXT NOT NULL, accent_overrides TEXT, created_at TEXT NOT NULL, schema_version INTEGER NOT NULL DEFAULT 1)`
- `child_profiles(id TEXT PK, first_name TEXT, birthday_month INTEGER CHECK(1..12), birthday_day INTEGER CHECK(1..31), favorite_color TEXT, favorite_toy TEXT, interests TEXT NOT NULL DEFAULT '[]', schema_version INTEGER NOT NULL DEFAULT 1)` — note: **no `birthday_year` column ever** (F-4).
- `memory_snippets(id TEXT PK, companion_id TEXT NOT NULL REFERENCES companions(id) ON DELETE CASCADE, child_profile_id TEXT NOT NULL DEFAULT 'self' REFERENCES child_profiles(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK IN ('preference','fact','story-state'), content TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT, last_accessed_at TEXT NOT NULL, redactor_version INTEGER NOT NULL, activity_tag TEXT, schema_version INTEGER NOT NULL DEFAULT 1)`
- `meta(key TEXT PRIMARY KEY, value TEXT)`
- Indexes: `idx_snippets_companion_kind_laa(companion_id, kind, last_accessed_at)`, `idx_snippets_activity_tag(activity_tag)`.
- Every column is TEXT, INTEGER, or NULL (no BLOB) — AC-42 / §6.RD-4 export-friendliness.

### Tests (jest)

| Test ID | File | Asserts |
|---|---|---|
| `db.test.ts > opens with WAL and FK enforced` | db.test.ts | `PRAGMA journal_mode` returns `wal`; `PRAGMA foreign_keys` returns `1`. (AC-01.) |
| `db.test.ts > all four tables exist after bootstrap` | db.test.ts | `SELECT name FROM sqlite_master WHERE type='table'` includes `companions`, `child_profiles`, `memory_snippets`, `meta`. (AC-02.) |
| `db.test.ts > bootstrap is idempotent` | db.test.ts | Calling `getDb()` twice does not throw and leaves the table set unchanged. (AC-03 / NF-2.) |
| `db.test.ts > foreign-key cascade on companion delete` | db.test.ts | Inserting a companion + snippets, deleting the companion, asserting child snippets are gone. (AC-04.) |
| `db.test.ts > migration stub carries the verbatim comment` | db.test.ts | `grep -F "// future migrations land here" apps/mobile/src/memory/db/migrations.ts` exits 0. (Forwarded low — F-2 step 4.) |
| `uuid.test.ts > version nibble is 7` | uuid.test.ts | Position 14 of the v7 string is the literal `7`. (AC-44 partial.) |
| `uuid.test.ts > variant bits are 10` | uuid.test.ts | High two bits of position-19 hex char are `10` (`8|9|a|b`). |
| `uuid.test.ts > 48-bit timestamp matches Date.now() within 5 ms` | uuid.test.ts | Decode high 48 bits, compare to `Date.now()` captured around the call. |
| `uuid.test.ts > monotonic across 1000 calls` | uuid.test.ts | Generate 1000 ids in a tight loop; assert sort-order matches generation order. |
| `factory-reset.test.ts > writes survive a normal restart, are wiped after factoryResetMemory` | factory-reset.test.ts | Insert sentinel row → simulate restart via `closeDb()` → row still present; `factoryResetMemory()` → row absent + tables re-bootstrapped. (AC-34 API-level.) |

### Acceptance

- **AC-01** opening with WAL + FK enabled.
- **AC-02** all four tables exist after first open.
- **AC-03 / NF-2** bootstrap idempotent.
- **AC-04** FK cascade.
- **AC-34** (API-level only; UI affordance lands in S5).
- **AC-42** partial (DDL-level: TEXT/INTEGER/NULL only — full audit reruns in S5).
- **AC-43** partial (`schema_version` on every table row — full audit reruns in S5).
- **AC-44** partial (UUID v7 conformance — full schema-wide audit reruns in S5).
- **AC-45** partial (no BLOB columns introduced).
- **AC-40** post-install (`turbo run dep-allowlist --filter=imaginary-friend-mobile` exits 0 with `expo-crypto` added).
- **Forwarded low (F-2 step 4):** literal `// future migrations land here` comment present in `migrations.ts`.
- **Cross-slice gate:** `pnpm -F imaginary-friend-mobile typecheck | lint | test` exit 0 after the S1 PR.

---

## Slice S2 — Repos (Companion / ChildProfile / MemorySnippet typed CRUD)

> Realises intent AD-2 (parse-on-return + strip-on-read), AD-9 (no React context — direct typed function imports), AD-10 (single mutator per table). Maps to spec F-3..F-6, F-12.

### Files to create

| Path | Purpose |
|---|---|
| `apps/mobile/src/memory/repo/companion.ts` | `upsertCompanion`, `getCompanion`, `listCompanions`. Every getter ends with `Companion.parse(row)` before returning (forwarded low — strip-on-read enforcement). |
| `apps/mobile/src/memory/repo/child-profile.ts` | `getChildProfile`, `patchChildProfile`. Sentinel `id='self'` (single-child per `vision.md A-12`, intent AD-2). On empty DB, `getChildProfile()` returns `ChildProfile.partial().parse({})` with `{ interests: [] }` default (forwarded low — F-10 step 3). |
| `apps/mobile/src/memory/repo/memory-snippet.ts` | `writeSnippet`, `listSnippets`, `deleteSnippet`, `clearStoryState`. Public write boundary applies a zod refinement that rejects `kind: 'story-state'` without `activityId` (forwarded low — F-12 zod refinement at write boundary). Calls the redactor module (S3 replaces the S2 stub). Every getter ends with `MemorySnippet.parse(row)`. |
| `apps/mobile/src/memory/redactor/index.ts` (S2 stub) | **Stub only at this slice:** `export const REDACTOR_VERSION = 1; export const redact = (s: string) => ({ ok: true as const, text: s });`. S3 replaces the body without changing the exported shape. |
| `apps/mobile/src/memory/index.ts` (extended) | Re-exports the full S2 surface (`upsertCompanion`, `getCompanion`, `listCompanions`, `getChildProfile`, `patchChildProfile`, `writeSnippet`, `listSnippets`, `deleteSnippet`, `clearStoryState`) on top of S1's exports. |
| `apps/mobile/src/memory/__tests__/repo.companion.test.ts` | Round-trip CRUD + strip-on-read for companions. |
| `apps/mobile/src/memory/__tests__/repo.child-profile.test.ts` | Sentinel + empty default + patch partiality + strip-on-read for child profiles. |
| `apps/mobile/src/memory/__tests__/repo.memory-snippet.test.ts` | Write/list/delete + FK rejection + `clearStoryState` + zod refinement for snippets. |

### Function signatures (pseudocode-level)

```ts
// apps/mobile/src/memory/repo/companion.ts
import { Companion } from "imaginary-friend-shared-types";
export async function upsertCompanion(input: Omit<Companion, "id" | "created_at"> & { id?: string }): Promise<Companion>;
export async function getCompanion(id: string): Promise<Companion | null>;
export async function listCompanions(): Promise<Companion[]>;
// Every getter ends with Companion.parse(row) before returning.

// apps/mobile/src/memory/repo/child-profile.ts
import { ChildProfile } from "imaginary-friend-shared-types";
export async function getChildProfile(): Promise<ChildProfile>;
// On absent row, returns ChildProfile.partial().parse({}) — i.e., { interests: [] } per default.
export async function patchChildProfile(patch: Partial<ChildProfile>): Promise<ChildProfile>;
// Partial patch: only-supplied fields overwrite; absent fields preserved; sentinel id='self' at rest.

// apps/mobile/src/memory/repo/memory-snippet.ts
import { MemorySnippet } from "imaginary-friend-shared-types";
import type { WriteResult } from "../index";

// Zod refinement at the write boundary (forwarded low — F-12):
// const WriteSnippetInput = z.object({...}).superRefine((val, ctx) => {
//   if (val.kind === "story-state" && !val.activityId) {
//     ctx.addIssue({ code: "custom", message: "activityId required for kind=story-state" });
//   }
// });
export async function writeSnippet(input: {
  companionId: string;
  kind: MemorySnippet["kind"];
  content: string;
  activityId?: string;
}): Promise<WriteResult>;
// 1) WriteSnippetInput.parse(input)
// 2) const r = redact(input.content); if (!r.ok) return { ok: false, reason: "redacted", categories: r.categories };
// 3) Insert with id = await uuidv7(); content = r.text; redactor_version = REDACTOR_VERSION;
//    created_at = now; last_accessed_at = now; expires_at per kind; activity_tag = input.activityId ?? null;
// 4) MemorySnippet.parse(rowToShared(row)) and return { ok: true, snippet }.

export async function listSnippets(companionId: string): Promise<MemorySnippet[]>;
// SELECT WHERE companion_id = ?; map each row through rowToShared + MemorySnippet.parse.

export async function deleteSnippet(id: string): Promise<void>;

export async function clearStoryState(activityId: string): Promise<number>;
// DELETE FROM memory_snippets WHERE kind='story-state' AND activity_tag = ?; returns rowsAffected.
```

### Public surface

Extend `apps/mobile/src/memory/index.ts` to re-export the typed `memoryStore` API barrel:

```ts
export { getDb, closeDb, uuidv7 } from "./...";   // S1
export { factoryResetMemory as factoryReset } from "./factory-reset";   // S1 — spec §5.B / AC-34 literal name
export {
  upsertCompanion, getCompanion, listCompanions,
  getChildProfile, patchChildProfile,
  writeSnippet, listSnippets, deleteSnippet, clearStoryState,
} from "./repo/...";                                                   // S2
// S4 will add buildMemoryEnvelope, trimForOverflow, MemoryStoreError.
// S5 will add prune_memory cue handler + sweepExpiredFacts as public exports.

export type WriteResult =
  | { ok: true; snippet: MemorySnippet }
  | { ok: false; reason: "redacted"; categories: RedactionCategory[] };
```

### Tests (jest)

| Test ID | Asserts |
|---|---|
| `repo.companion.test.ts > upsert round-trips` | Freshly written companion is returned from `getCompanion(id)` with all shared-types fields equal; UUID v7 generated server-side when `id` omitted; `created_at` populated as ISO-8601 UTC. (AC-05.) |
| `repo.companion.test.ts > listCompanions returns parsed values only` | `Object.keys` contains zero at-rest diagnostic columns (`schema_version`). (AC-09 companion slice.) |
| `repo.child-profile.test.ts > empty DB returns ChildProfile.partial default with interests: []` | (AC-06; forwarded low — F-10 step 3.) |
| `repo.child-profile.test.ts > patch only overwrites supplied fields` | `patchChildProfile({ first_name: "Ada" })` updates `first_name`, leaves other fields unchanged. (AC-07.) |
| `repo.child-profile.test.ts > sentinel 'self' is stripped on read` | Returned value has no `id` key (it's `ChildProfile` shape, not at-rest shape). |
| `repo.memory-snippet.test.ts > write/list round-trip` | `writeSnippet({ ... })` returns `{ ok: true, snippet }` for clean text; subsequent `listSnippets(companionId)` includes it. (AC-08.) |
| `repo.memory-snippet.test.ts > listSnippets strips at-rest columns` | Returned objects have keys exactly from `MemorySnippet` schema — no `companion_id`, `child_profile_id`, `last_accessed_at`, `redactor_version`, `activity_tag`, `schema_version`. (AC-09.) |
| `repo.memory-snippet.test.ts > story-state without activityId throws ValidationError` | `writeSnippet({ kind: 'story-state', companionId, content: "x" })` throws a typed validation error. (AC-24; forwarded low — F-12.) |
| `repo.memory-snippet.test.ts > clearStoryState deletes matched rows only` | Insert 3 story-state rows under activityId A, 1 under B, plus 1 preference + 1 fact; `clearStoryState('A')` returns 3 and deletes only those. (AC-23.) |
| `repo.memory-snippet.test.ts > unknown companionId causes FK rejection` | Surface as typed `ValidationError`/`MemoryStoreError`. |

### Acceptance

- **AC-05, AC-06, AC-07, AC-08, AC-09, AC-23, AC-24.**
- **Forwarded low (AD-2 strip-on-read):** every repo getter ends with `<SharedType>.parse(row)`; verified by inspection + the strip-on-read tests.
- **Forwarded low (F-10 step 3):** `getChildProfile()` returns the empty `ChildProfile.partial()`-shaped default `{ interests: [] }` on a fresh DB; reverified at S4 inside `buildMemoryEnvelope`.
- **Forwarded low (F-12):** `writeSnippet({ kind: 'story-state' })` without `activityId` throws via the zod refinement applied at the public write boundary (not buried in repo internals).
- **Cross-slice gate:** `pnpm -F imaginary-friend-mobile typecheck | lint | test` exit 0; `dep-allowlist` exits 0 (no new dep at this slice).

---

## Slice S3 — Redactor (versioned, dual-pass, Hermes-safe)

> Realises intent AD-3 (write-site pass + pure module; send-site reuse lands in S4). Maps to spec F-7, F-8. Replaces the S2 stub with the real implementation.

### Files to create

| Path | Purpose |
|---|---|
| `apps/mobile/src/memory/redactor/patterns.ts` | Hermes-safe regex constants — non-capturing groups `(?:...)` and forward lookahead `(?=...)` only. **No lookbehind, no named groups** (`(?<`). One exported `RegExp` per category. |
| `apps/mobile/src/memory/redactor/rules.ts` | Versioned, frozen rule registry. Exports `REDACTOR_VERSION = 1` and an immutable array of `{ category: RedactionCategory; pattern: RegExp }` rule entries assembled from `patterns.ts`. |
| `apps/mobile/src/memory/redactor/index.ts` | **Replaces the S2 stub.** Exports `redact(input: string): { text: string; redactor_version: number; redactions: RedactionMarker[] }` AND the previously stubbed surface `{ REDACTOR_VERSION, redact }` such that on any rule fire it returns `{ ok: false, categories: [...] }` (shape consumed by `writeSnippet` per spec §5.B). Pure module — no I/O, no clock. |
| `apps/mobile/src/memory/__tests__/redactor.test.ts` | Per-category ≥5+5 cases + Hermes-safe meta-test + idempotency + corpus test. |

> **Note on the `redact` return shape.** The spec §5.C / AD-3 contract is a tagged-union return `{ ok: true; text } | { ok: false; categories }`. The "richer" shape `{ text; redactor_version; redactions }` named in the orchestrator prompt is the *internal* shape used to instrument diagnostics; the *exported* `redact(...)` returns the spec-mandated tagged union. The implementation MAY surface the richer shape via a sibling export (e.g., `redactDetailed(...)`) but is not required to for v1.

### Function signatures (pseudocode-level)

```ts
// apps/mobile/src/memory/redactor/patterns.ts
export const PATTERN_STREET_ADDRESS: RegExp;
export const PATTERN_HONORIFIC_LASTNAME: RegExp;
export const PATTERN_EMAIL: RegExp;
export const PATTERN_PHONE: RegExp;
export const PATTERN_AGE_WITH_YEAR_OF_BIRTH: RegExp;
// Each is constructed with /.../i flags as needed.
// All sources MUST NOT contain "(?<" (lookbehind / named groups forbidden — Hermes G4).

// apps/mobile/src/memory/redactor/rules.ts
export const REDACTOR_VERSION = 1;
export type RedactionCategory =
  | "street_address" | "honorific_lastname" | "email" | "phone" | "age_with_year_of_birth";
export const RULES: ReadonlyArray<{ category: RedactionCategory; pattern: RegExp }>;
// Object.freeze applied at module init.

// apps/mobile/src/memory/redactor/index.ts
export { REDACTOR_VERSION, RedactionCategory } from "./rules";
export type RedactionResult =
  | { ok: true; text: string }
  | { ok: false; categories: RedactionCategory[] };
export function redact(input: string): RedactionResult;
// Iterates RULES; any match → { ok: false, categories } with duplicates de-duplicated.
// No match → { ok: true, text: input } (no scrubbing in v1 — hard reject, per AD-3).
```

### Write-site wiring (single edit in `repo/memory-snippet.ts`)

The S2 stub call site (`const r = redact(input.content); if (!r.ok) return ...`) needs no signature change; only the imported `redact` body changes from S2's pass-through to S3's real implementation. The `redactor_version` column on every persisted row receives the imported `REDACTOR_VERSION` constant (AC-17 stamping).

### Pattern coverage (per NF-10 / spec §5.C / AC-10..AC-14)

Each pattern MUST be unit-tested with **≥ 5 positive** matches and **≥ 5 negative** non-matches (binding floor per outline §S3 acceptance / intent reviewer-findings forwarded gate):

| Category | Positive examples (≥5) | Negative examples (≥5) |
|---|---|---|
| `street_address` | `"123 Maple Street"`, `"1600 Pennsylvania Ave"`, `"45 Oak Rd"`, `"7 Elm Lane"`, `"22 King Blvd"` | `"My address book is full"`, `"I love streetlights"`, `"avenue of dreams"`, `"Lane 9 of the highway"`, `"a busy road"` |
| `honorific_lastname` | `"Mr. Henderson"`, `"Mrs. Patel"`, `"Ms. Singh"`, `"Dr. Lopez"`, `"Mx. Park"` | `"the doctor visited"`, `"mister rogers"` (lowercase, no period), `"mr. or mrs."` (no surname), `"Mr Bean"` (no period), `"missus"` (informal) |
| `email` | `"family@example.com"`, `"a.b@x.io"`, `"first.last+tag@sub.example.co.uk"`, `"hello@world.org"`, `"x@y.zz"` | `"family at example dot com"`, `"@handle"` (no domain), `"hello@"` (no domain), `"hello.world"` (no @), `"a@b"` (no TLD) |
| `phone` | `"(415) 555-1212"`, `"415-555-1212"`, `"415.555.1212"`, `"+44 7700 900123"`, `"+1 (415) 555-1212"` | `"call me later"`, `"12345"` (too short), `"the year 1984"`, `"area code 415"` (words), `"version 4.1.5.1212"` (dotted but non-phone shape) |
| `age_with_year_of_birth` | `"I'm 7 and I was born in 2018"`, `"I am 9 born 2016"`, `"born 2017"`, `"I'm 5, born in 2020"`, `"age 8 (b. 2017)"` | `"I'm 7"` (no year), `"born in winter"`, `"I am happy"`, `"the year 2018 was great"` (no age), `"I'm 12 years old"` (>10 — out of corpus; clean) |

(The negative-for-`age` last case acknowledges that `age` matches require the conjunction of a small-int age **and** a nearby 4-digit year; a bare 4-digit year or a bare age MUST NOT trigger the rule.)

Plus **Hermes-safe meta-test:** read each rule's `.source` and assert `source.includes("(?<") === false`.

Plus **idempotency test:** for clean text `s`, `redact(redact(s).text ?? s)` is identical to `redact(s)`.

Plus **corpus test:** 200 synthetic strings (mixed clean + dirty) fed through `redact()`; assertions on aggregate behaviour catch catastrophic backtracking regressions (test wall-clock < 500 ms).

### Tests (jest)

| Test ID | Asserts |
|---|---|
| `redactor.test.ts > street_address — 5 positive + 5 negative` | AC-10 + NF-10 floor. |
| `redactor.test.ts > honorific_lastname — 5 positive + 5 negative` | AC-11 + NF-10 floor. |
| `redactor.test.ts > email — 5 positive + 5 negative` | AC-12 + NF-10 floor. |
| `redactor.test.ts > phone — 5 positive + 5 negative` | AC-13 + NF-10 floor. |
| `redactor.test.ts > age_with_year_of_birth — 5 positive + 5 negative` | AC-14 + NF-10 floor. |
| `redactor.test.ts > clean text returns ok:true text unchanged` | AC-15. |
| `redactor.test.ts > Hermes-safe meta-test asserts no lookbehind / named groups across RULES` | Intent G4. |
| `redactor.test.ts > redact() is idempotent for clean text` | AD-3 idempotency invariant. |
| `redactor.test.ts > 200-string corpus completes in < 500 ms with no false aggregate behaviour` | Catastrophic-backtracking guard. |
| `repo.memory-snippet.test.ts > write-site rejection writes nothing` | `writeSnippet({ content: "I live at 123 Maple Street", ... })` returns `{ ok: false, categories: ['street_address'] }` AND `SELECT COUNT(*) FROM memory_snippets` after the call is unchanged. (AC-16.) |
| `repo.memory-snippet.test.ts > redactor_version stamped on persisted rows` | (AC-17.) |
| (Regression) S2's repo suite re-runs against the real redactor with no regression. | Stub-to-real swap safety. |

### Acceptance

- **AC-10..AC-17.**
- **Forwarded gate:** ≥ 5 positive + ≥ 5 negative cases per category (outline §S3 acceptance / intent reviewer gate).
- **Intent G4:** Hermes-safe meta-test green.
- **Regression:** S2 repo tests continue to pass with the real redactor wired (no change to `writeSnippet` signature; only the imported `redact` body changes).
- **Cross-slice gate:** `pnpm -F imaginary-friend-mobile typecheck | lint | test` exit 0.

---

## Slice S4 — Envelope Builder + Trim + 413 Mapping

> Realises intent AD-3 (send-site pass), AD-4 (TTL sweep as builder step 1), AD-5 (build ordering + `validateMemoryEnvelopeSize` delegation + `last_accessed_at` bump), AD-6 (single shared `trimForOverflow`; `MemoryStoreError("preferences_over_cap")` literal). Maps to spec F-9, F-10, F-11 (sweep helper here; app-start wiring in S5), F-13.

### Files to create

| Path | Purpose |
|---|---|
| `apps/mobile/src/memory/envelope/errors.ts` | Discriminated-union type `MemoryStoreError("companion_not_found" \| "preferences_over_cap" \| "envelope_too_large" \| "factory_reset_failed", cause?: unknown)`. Exported from the public barrel. **Literal codes match spec §5.D / intent Error Model verbatim** — no class-named variants like `TrimImpossibleError` (intent gate medium row). |
| `apps/mobile/src/memory/envelope/trim.ts` | `trimForOverflow({ companionId }): Promise<MemoryRecord>` — the shared deletion function used by both 413 retry and `prune_memory`. AND `trimForOverflowFromArray(snippets, cap): MemorySnippet[]` — pure helper used inside `buildMemoryEnvelope` for the greedy in-build trim (so the deletion ordering of in-build trimming and DB-side trimming agree). |
| `apps/mobile/src/memory/envelope/build.ts` | `buildMemoryEnvelope({ companionId }): Promise<MemoryRecord>` — the 7-step builder. Imports `validateMemoryEnvelopeSize` from `imaginary-friend-shared-types` (no local size math, ever — intent G5 / AD-5). |
| `apps/mobile/src/memory/sweep.ts` (skeleton, populated in S5) | `sweepExpiredFacts(now?: Date): Promise<number>` — at S4 this lands as a standalone function called from `build.ts` step 1; S5 adds the app-start invocation in `db/index.ts`. |
| `apps/mobile/src/memory/index.ts` (extended) | Re-exports `buildMemoryEnvelope`, `trimForOverflow`, `MemoryStoreError`, and `sweepExpiredFacts`. |
| `apps/mobile/src/memory/__tests__/envelope.build.test.ts` | Build ordering + send-site redaction + sweep-runs-first + size cap + `last_accessed_at` bump + `ChildProfile.partial` fallback. |
| `apps/mobile/src/memory/__tests__/envelope.trim.test.ts` | Trim ordering + never-drop-preference + `preferences_over_cap` literal + round-trip with `buildMemoryEnvelope`. |

### Function signatures (pseudocode-level)

```ts
// apps/mobile/src/memory/envelope/errors.ts
export type MemoryStoreErrorCode =
  | "companion_not_found"
  | "preferences_over_cap"
  | "envelope_too_large"
  | "factory_reset_failed";

export class MemoryStoreError extends Error {
  readonly code: MemoryStoreErrorCode;
  readonly cause?: unknown;
  constructor(code: MemoryStoreErrorCode, cause?: unknown);
}

// apps/mobile/src/memory/envelope/trim.ts
import { validateMemoryEnvelopeSize, MemorySnippet, MemoryRecord } from "imaginary-friend-shared-types";

export async function trimForOverflow(input: { companionId: string }): Promise<MemoryRecord>;
// 1) Load all snippets for companion ordered by (kind_priority DESC, last_accessed_at ASC, id ASC)
//    where kind_priority = fact:2, story-state:1, preference:0.
// 2) Pop lowest-value entries one at a time, DELETE them from DB, until validateMemoryEnvelopeSize(remaining) === true.
// 3) NEVER delete a kind='preference' row. If remaining is preference-only and still over cap,
//    log MemoryStoreError("preferences_over_cap") in-process and return the (still-over-cap) trimmed envelope as-is.
// 4) Bump last_accessed_at = now for surviving snippets (forwarded low — F-13 step 4).
// 5) Compose and parse-return MemoryRecord (Companion + ChildProfile + MemorySnippet[] via parse-on-return).

export function trimGreedyForBuild(
  candidates: MemorySnippetWithKindPriority[],
): MemorySnippet[];
// Pure helper used inside buildMemoryEnvelope step 6. Appends candidates (already AD-5-ordered)
// until count > 64 OR validateMemoryEnvelopeSize(running) would return false; stops on first overflow.

// apps/mobile/src/memory/envelope/build.ts
import { validateMemoryEnvelopeSize, MemoryRecord, ChildProfile } from "imaginary-friend-shared-types";
import { sweepExpiredFacts } from "../sweep";
import { redact, REDACTOR_VERSION } from "../redactor";
import { MemoryStoreError } from "./errors";

export async function buildMemoryEnvelope(input: { companionId: string }): Promise<MemoryRecord>;
// Step-by-step (mirrors spec F-10 + AD-5):
// 1) await sweepExpiredFacts(new Date())
// 2) const companion = await getCompanion(input.companionId);
//    if (!companion) throw new MemoryStoreError("companion_not_found");
// 3) const childProfile = (await getChildProfile()) ?? ChildProfile.partial().parse({});
//    // forwarded low — F-10 step 3 fallback to empty .partial()
// 4) Load candidate snippet rows for companion ordered by
//    (kind_priority ASC, last_accessed_at DESC, id ASC),
//    where kind_priority = preference:0, story-state:1, fact:2.
// 5) Re-run the SEND-SITE redactor over each snippet's content:
//      const r = redact(row.content);
//      if (!r.ok) { droppedCount++; continue; }   // dropped, NOT deleted from DB (AD-3)
// 6) Greedily fit via trimGreedyForBuild(...) — stop on first overflow (count > 64 OR
//    validateMemoryEnvelopeSize(running) === false).
// 7) UPDATE memory_snippets SET last_accessed_at = ? WHERE id IN (...survivors)
//    (forwarded low — F-13 step 4 / AD-5 step 6 bump on survivors).
// 8) Compose MemoryRecord; MemoryRecord.parse(...) and return.

// apps/mobile/src/memory/sweep.ts
export async function sweepExpiredFacts(now?: Date): Promise<number>;
// DELETE FROM memory_snippets WHERE kind='fact' AND last_accessed_at < (now - 30 minutes); returns rowsAffected.
// (S5 adds the app-start trigger; this slice exposes the function + calls it from build.ts step 1.)
```

### Steps in `buildMemoryEnvelope` (mirrors spec F-10 step-by-step)

1. **Sweep expired `kind=fact` rows** (`sweepExpiredFacts(now)` — `now − 30 min` boundary).
2. **Load companion**; if missing, throw `new MemoryStoreError("companion_not_found")`.
3. **Load `ChildProfile`**; if the sentinel `'self'` row is absent, fall back to `ChildProfile.partial().parse({})` (forwarded low — F-10 step 3; no parse error, no thrown ValidationError).
4. **Load candidate snippets** for the companion, ordered `(kind_priority ASC, last_accessed_at DESC, id ASC)` where `kind_priority = { preference: 0, story-state: 1, fact: 2 }`. UUID v7 + `id ASC` tie-break is deterministic by construction (AD-8).
5. **Send-site redact** — re-run `redact(row.content)` (current binary's rules); drop rows where `!r.ok` from the envelope (counted into `droppedCount` for diagnostics; **never DELETE-from-DB** — AD-3 §6.RD-1).
6. **Greedy fit via shared trim helper** (`trimGreedyForBuild`) under the §5 cap: append until count > 64 OR `validateMemoryEnvelopeSize(running)` would return false; stop on first overflow. **The size check delegates to `validateMemoryEnvelopeSize` — no local size math anywhere in `envelope/**` (intent G5 / AD-5).**
7. **Bump `last_accessed_at = now`** on every survivor (forwarded low — F-13 step 4 / AD-5 step 6).
8. **Compose + parse-return** a `MemoryRecord` (parse-on-return strips all at-rest diagnostic columns; AD-2).

### Tests (jest)

| Test ID | Asserts |
|---|---|
| `envelope.build.test.ts > builder calls sweepExpiredFacts first` | Spy on `sweepExpiredFacts`; assert it is invoked before the candidate-snippets SELECT. (AC-22.) |
| `envelope.build.test.ts > unknown companionId throws MemoryStoreError("companion_not_found")` | Error has `code === "companion_not_found"`. |
| `envelope.build.test.ts > empty DB yields a valid MemoryRecord with ChildProfile.partial defaults` | (Forwarded low — F-10 step 3.) |
| `envelope.build.test.ts > AD-5 build ordering is preference → story-state → fact, MRU within priority` | Synthetic snippet set; assert the envelope order matches `(kind_priority ASC, last_accessed_at DESC, id ASC)`. |
| `envelope.build.test.ts > 65th-snippet case trims to 64` | (AC-26.) |
| `envelope.build.test.ts > 32 KB serialised case trims to ≤ 32 KB` | (AC-27.) |
| `envelope.build.test.ts > every returned envelope passes validateMemoryEnvelopeSize` | Universal post-condition. (AC-28.) |
| `envelope.build.test.ts > send-site redactor drops failing rows from envelope but does NOT delete from DB` | Manually insert a row whose `content` would now fail the current `redact()`. Post-build: row is absent from `MemoryRecord.memory_snippets` AND still present in `SELECT * FROM memory_snippets`. (AC-18, AC-19.) |
| `envelope.build.test.ts > validateMemoryEnvelopeSize is the sole size-math source` | Either (a) a mock spy asserts the helper is called from `envelope/**`, OR (b) a structural grep test asserts `envelope/**` source has no manual `JSON.stringify(...).length` arithmetic. (Intent G5 / AD-5.) |
| `envelope.build.test.ts > last_accessed_at bumped on survivors, untouched on non-survivors` | Insert known-old fact + known-old preference; build; assert post-build `last_accessed_at` of the survivor === build's `now` argument; assert the non-survivor's `last_accessed_at` is unchanged. (Forwarded low — F-13 step 4 / AD-5 step 6.) |
| `envelope.trim.test.ts > AD-6 trim ordering is fact → story-state, oldest first, never preference` | (AC-29, AC-30, AC-31.) |
| `envelope.trim.test.ts > trim then build round-trip passes validateMemoryEnvelopeSize` | (AC-32.) |
| `envelope.trim.test.ts > preferences-only over-cap surfaces MemoryStoreError("preferences_over_cap") and returns trimmed envelope` | (a) zero preferences deleted, (b) error logged with the literal code `"preferences_over_cap"`, (c) the over-cap envelope is returned (not thrown). (AC-33. Naming MUST be the literal string — no `TrimImpossibleError` — intent gate medium row.) |

### Acceptance

- **AC-18, AC-19, AC-22, AC-26, AC-27, AC-28, AC-29, AC-30, AC-31, AC-32, AC-33.**
- **Forwarded low (F-13 step 4 / AD-5 step 6):** `last_accessed_at = now` bump on envelope survivors.
- **Forwarded low (F-10 step 3):** empty `ChildProfile.partial()` fallback inside the builder.
- **Intent gate medium (AD-6 step 3 / Error Model):** literal `MemoryStoreError("preferences_over_cap")` used at the call site — no `TrimImpossibleError` or other variant.
- **Intent G5 / AD-5:** `validateMemoryEnvelopeSize` is the single source of truth for the cap; no local size arithmetic anywhere in `envelope/**`.
- **AD-3 contract:** send-site pass drops-but-does-not-delete (AC-18).
- **Cross-slice gate:** `pnpm -F imaginary-friend-mobile typecheck | lint | test` exit 0.

---

## Slice S5 — `prune_memory` Cue + Fact TTL Sweep + Glue + Full Acceptance

> Realises intent AD-4 (app-start sweep), AD-6 (`prune_memory` SSE cue handler module; SSE dispatcher itself lives in feature 008), AD-7 (UI affordance — the button, gated by `__DEV__`). Maps to spec F-11 (app-start trigger), F-12, F-14, F-15.

### Files to create

| Path | Purpose |
|---|---|
| `apps/mobile/src/memory/cues/prune-memory.ts` | `handlePruneMemoryCue({ companionId }): Promise<void>` — a thin wrapper that calls `trimForOverflow({ companionId })` exactly once and discards the returned envelope (per spec §5.D caller-contract: the cue is advisory, **no retry**). |
| `apps/mobile/src/memory/sweep.ts` (S5 edits) | The function landed in S4; S5 adds **app-start invocation in `db/index.ts`** (one-shot, AC-21) after PRAGMAs + `runMigrations`. Verify the pre-build invocation already present from S4. |
| `apps/mobile/app/(root)/gallery.tsx` (single edit, append-only) | Add a `__DEV__`-gated `<Developer · Memory>` section at the bottom: `<FrostedCard>` + body `<Text>` + `<Pill>`-style button "Factory reset memory" → `Alert.alert("Reset memory?", "...", [{text:"Cancel"}, {text:"Reset", onPress: () => factoryResetMemory()}])`. **Conditionally OMITTED (not just hidden) when `__DEV__ === false`** — at JSX assembly time, gate the entire section behind `__DEV__ &&` (not a CSS `display: none`). Single block addition; no other changes to `/gallery`. |
| `apps/mobile/src/memory/index.ts` (extended) | Re-exports `handlePruneMemoryCue` from `cues/`. |
| `apps/mobile/src/memory/__tests__/cues.prune-memory.test.ts` | Asserts the handler calls `trimForOverflow` exactly once and does not call it again on a thrown error (no retry storm). Also asserts the handler is a thin wrapper (deletion ordering inherited byte-for-byte from `trimForOverflow`). |
| `apps/mobile/src/memory/__tests__/sweep.test.ts` | TTL boundary test with a fixed `now`; app-start sweep called exactly once on first `getDb()`; AC-25 never-delete-preference invariant. |
| `apps/mobile/src/memory/__tests__/gallery-factory-reset.test.tsx` | Renders `/gallery` with mocked `global.__DEV__ = true` → button present; with `global.__DEV__ = false` → button **absent from render tree** (not just hidden). (AC-35, AC-36.) |
| `apps/mobile/src/memory/__tests__/integration.acceptance.test.ts` | End-to-end suite covering AC-1..AC-45 (storage + API + redactor + send-site + retention + size cap + trim + factory reset + tooling + export-friendliness). |

### Function signatures (pseudocode-level)

```ts
// apps/mobile/src/memory/cues/prune-memory.ts
import { trimForOverflow } from "../envelope/trim";

export async function handlePruneMemoryCue(input: { companionId: string }): Promise<void> {
  // Spec §5.D caller-contract: the cue is advisory. One call, no retry.
  await trimForOverflow(input);
}

// apps/mobile/src/memory/db/index.ts (S5 edit — append to bootstrap)
import { sweepExpiredFacts } from "../sweep";
// ... inside getDb() bootstrap path, AFTER runMigrations(db):
await sweepExpiredFacts(new Date()); // AC-21 app-start trigger
```

### Gallery edit (single block addition)

```tsx
// apps/mobile/app/(root)/gallery.tsx (append before the closing </ScrollView>)
{__DEV__ && (
  <FrostedCard>
    <Text variant="heading3">Developer · Memory</Text>
    <Text>Wipes the local kid-safe memory database. Used for back-to-back demos.</Text>
    <Pressable
      onPress={() =>
        Alert.alert("Factory reset memory?", "This wipes the local memory DB. Cannot be undone.", [
          { text: "Cancel", style: "cancel" },
          { text: "Reset", style: "destructive", onPress: () => { void factoryReset(); } },
        ])
      }
    >
      <Text>Factory reset memory</Text>
    </Pressable>
  </FrostedCard>
)}
```

The condition is at JSX-assembly time so the entire subtree is absent from the React tree (and from accessibility traversal / deep-link target list) when `__DEV__ === false`.

### Tests (jest)

| Test ID | Asserts |
|---|---|
| `sweep.test.ts > TTL boundary: rows older than now-30min are deleted, others kept` | `sweepExpiredFacts(fixedNow)` deletes only `kind=fact` rows with `last_accessed_at < fixedNow - 30min`. Preferences and story-states untouched. (AC-20.) |
| `sweep.test.ts > app-start sweep called exactly once per getDb() singleton init` | Spy on `sweepExpiredFacts`; first `getDb()` triggers one call; subsequent `getDb()` calls do not retrigger. (AC-21.) |
| `sweep.test.ts > preferences never deleted by sweep or trim` | Property test across both code paths. (AC-25.) |
| `cues.prune-memory.test.ts > handler calls trimForOverflow exactly once` | Spy; assert `trimForOverflow.callCount === 1`; assert handler does not retry on error. |
| `cues.prune-memory.test.ts > handler is a thin wrapper (no re-implemented ordering)` | Spy on `trimForOverflow`; assert the cue handler does not also issue `DELETE` statements directly. |
| `gallery-factory-reset.test.tsx > dev-mode renders the Factory reset button` | Mock `global.__DEV__ = true`; render; query for the button text. (AC-35.) |
| `gallery-factory-reset.test.tsx > production-mode omits the Factory reset section from the tree` | Mock `global.__DEV__ = false`; render; assert the button is `null` in the rendered output (not just visually hidden). (AC-36.) |
| `integration.acceptance.test.ts > AC-1..AC-45 green` | Re-runs every AC group from S1..S4 plus the S5 cases, in one jest invocation, as the feature gate. |
| `integration.acceptance.test.ts > export-friendliness audit (AC-42..AC-45)` | Schema-wide: every column is TEXT/INTEGER/NULL (AC-42); every row carries `schema_version` (AC-43); every `id` column is UUID v7 with high-bit ms-timestamp consistent with `created_at` (AC-44); no opaque-blob / vector-embedding column added (AC-45). |

### Acceptance

- **AC-20, AC-21, AC-25, AC-35, AC-36** (new in this slice).
- **Full AC-1..AC-45 suite green** — binding feature-level acceptance gate per `feature-map.md L216` (Phase 4 review criterion).
- `pnpm -F imaginary-friend-mobile typecheck | lint | test` exit 0 (AC-37, AC-38, AC-39 full run).
- `turbo run dep-allowlist --filter=imaginary-friend-mobile` exits 0 (AC-40 — only `expo-crypto` was added in S1).
- `turbo run build --filter=imaginary-friend-mobile` exits 0 (AC-41 — `dep-allowlist` → `build` `dependsOn` wiring from feature 002 still passes).
- **Export-friendliness audit** AC-42..AC-45 schema-wide.
- **Zero files modified outside `apps/mobile/**`** except the implicit `pnpm-lock.yaml` from T-001's `npx expo install`.

---

## Cross-slice constraints (binding gates per slice boundary)

- **CI:** `pnpm -F imaginary-friend-mobile typecheck | lint | test | dep-allowlist` MUST be green at every slice boundary. (G-1..G-4 in `tasks.md`.)
- **Single-mutator rule** (`CONTEXT.md §6` / AD-10): exactly one SQLite connection, exactly one mutator entry point per table, no worker threads, no second handle, no `useNewConnection: true` outside the factory-reset reopen path.
- **Dependencies:** no new top-level deps beyond `expo-crypto` (added in T-001). The `dep-allowlist` gate (`apps/mobile/scripts/check-dep-allowlist.mjs`) re-runs at every slice boundary.
- **Touch zone:** no changes outside `apps/mobile/**` except the implicit `pnpm-lock.yaml` update from T-001.
- **Strip-on-read:** every repo getter (S2 onward) ends with `<SharedType>.parse(row)` before returning — the parse-on-return contract is the enforcement mechanism for AD-2 (forwarded low).
- **Public surface lock:** every slice extends `src/memory/index.ts` additively. Later slices may add exports but MUST NOT modify the signatures of prior-slice exports.
- **Forwarded reviewer findings:** every "Forwarded to Plan" row in `intent.md §"Reviewer Findings"` is realised as either (a) an explicit task in `tasks.md` or (b) an acceptance bullet on the owning slice in this plan. Cross-reference table in `tasks.md §"Forwarded findings traceability"`.

---

*End of plan.md.*
