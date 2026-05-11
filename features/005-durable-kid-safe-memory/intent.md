# Intent: durable-kid-safe-memory

**Feature ID:** 005-durable-kid-safe-memory
**Project:** 003-imaginary-friend
**Phase:** 4 — Feature Intent (consolidates spec + research + inherited architecture)
**Agent:** crispy-intent (autopilot)
**Touch zone:** `apps/mobile/**` only — single repo (`D:\Repos\imaginary-friend\`)
**Status:** Draft — ready for Structure
**Date:** 2026-05-10

---

## Vision Anchor

Feature 005 is the on-device realisation of `architecture.md §6.1 *Mobile — Durable Kid-Safe Memory*` and the producer of the `memory_envelope` that every `POST /v1/turn` request envelope (`architecture.md §5 *Request envelope*`) ships to the gateway. It delivers the **why now** for `vision.md TH-01` ("the companion remembers the child's name, interests, and preferences within a kid-safe envelope") and `vision.md TH-06` (kid-safe scoping is enforced *before* anything crosses the network boundary) ahead of feature 006 (companion picker — the first writer) and feature 008 (voice-loop client — the first reader). Per `feature-map.md` L210–216 the work is sized at five vertical slices and must keep the §6.1 at-rest schema **export-friendly** (UUID v7, no opaque blobs, no opaque vector embeddings, `schema_version` per row) so the future Parent-app project's memory-handoff path is not foreclosed (`architecture.md §10 OQ-04`). Mobile owns this work end-to-end; the gateway remains stateless w.r.t. child memory (`architecture.md §5 *Responsibilities by boundary*`).

---

## Architectural Decisions

> Every AD cites either an `architecture.md` anchor (§n / AP-n / OQ-n) or a `research.md` finding section. No bare opinions.

### AD-1 — Persistence layer: `expo-sqlite ~16.0.10` async API, singleton DB with WAL

**Decision.** Use the SDK-54-aligned `expo-sqlite ~16.0.10` already installed by feature 002 (`CONTEXT.md §2`, `research.md *Persistence Story* §"Installed version & wiring"`). Open the database **once** via `openDatabaseAsync('imaginary-friend.db')` inside a process-wide singleton module at `apps/mobile/src/memory/db/`; immediately issue `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL;` via `execAsync` (`research.md *Persistence Story* §"WAL / journal-mode posture"`). Writes that touch multiple statements use `withExclusiveTransactionAsync(async (txn) => …)` and route all statements through the passed `txn` handle (`research.md *Persistence Story* §"API drift"` — the non-exclusive variant is racey by design).

**Rationale.** `architecture.md §3 *Database* row` locks `expo-sqlite` (WAL) for the mobile durable store; `architecture.md §3 *Expo SDK alignment note*` makes `npx expo install` authoritative, which is why v16 supersedes the informative `^15` pin. Singleton + WAL gives readers a consistent snapshot during writes (`spec NF-1`) without the over-engineering of a connection pool. `closeAsync()` is mandatory before any `deleteDatabaseAsync('imaginary-friend.db')` because `openDatabaseAsync` returns the same cached connection per name unless `useNewConnection: true` is set (`research.md *Notable Gaps* §G10`) — the factory-reset path (AD-7) explicitly closes-then-deletes-then-reopens.

### AD-2 — Data model: shared-types consumed verbatim; sqlite rows carry diagnostic columns stripped on read

**Decision.** Import the `Companion`, `ChildProfile`, `MemorySnippet`, `MemoryRecord`, and `KidSafeRequest` zod schemas verbatim from `imaginary-friend-shared-types` (`packages/shared-types`). The at-rest sqlite rows extend the wire schemas with the diagnostic columns enumerated in `spec §5.A` (`companion_id`, `child_profile_id`, `last_accessed_at`, `redactor_version`, `activity_tag`, `schema_version`); these columns are **stripped before any row leaves the storage boundary** and are never present in a value that has been parsed against a shared-types schema. The `'self'` sentinel id on `child_profiles` is at-rest only (single-child per device per `vision.md A-12`). All `id` columns are UUID v7 strings; all timestamps are ISO-8601 UTC with offset (matches shared-types `IsoTimestamp` per `research.md *Shared-Types Schemas Available*`).

**Rationale.** `architecture.md §3 *Validation* row` mandates shared zod schemas as the single source of truth; `architecture.md §6.1` is the canonical entity table. `architecture.md §10 OQ-04` requires UUID v7 + JSON-serialisable columns + no opaque blobs so a future Parent-app handoff is not blocked. The strip-on-read contract is the defence-in-depth realisation of `architecture.md §5 *Responsibilities by boundary* — Durable kid-safe memory row` ("ships `memory_envelope` to the gateway on every turn") — by parsing returned values against the shared-types schemas before they leave `src/memory/`, no at-rest diagnostic column can ever appear on the wire.

### AD-3 — Redactor: versioned, dual-pass (write + pre-send), Hermes-safe

**Decision.** A pure, side-effect-free `redact(input: string): RedactionResult` module (`apps/mobile/src/memory/redactor/`) exports a frozen rule registry covering the five categories named in `architecture.md §6.1` (street_address, honorific_lastname, email, phone, age_with_year_of_birth) plus a `REDACTOR_VERSION` integer constant. The redactor runs at **both** write site (`writeSnippet`) and immediately before every envelope-send (`buildMemoryEnvelope`). On a write-site rule fire the snippet is **hard-rejected** (no half-redacted persistence — `spec §6.RD-1` rationale: "a half-redacted snippet is harder to reason about than a clean reject + a parent-friendly fallback"). On a send-site rule fire the row is **dropped from the envelope but not deleted from the DB** (so the diagnostic value of `redactor_version` is preserved and rows survive a future rule-set rollback). Regex patterns are restricted to non-capturing groups `(?:…)` and forward lookahead only — **no lookbehind, no named groups** — and the unit suite runs the same patterns in jest (mobile) so Hermes-equivalent behaviour is exercised in CI.

**Rationale.** `architecture.md §5 *PII redaction guarantee*` makes the pre-send pass contractually load-bearing because "a record written under v1 rules might be sent under v3 rules". `architecture.md §9 AP-10` (PII leakage via durable memory), `architecture.md §9 AP-11` (recording / transcript retention — the durable layer only ever stores **post-redaction summary text**, never raw transcripts, satisfying AP-11's "no verbatim transcript persistence" mitigation), and `architecture.md §7 *Voice-data minimisation & retention*` ("the only durable conversational artefact is PII-redacted `MemorySnippet` summary text per §6.1") are the policy anchors; `vision.md A-03 strengthened` is the operational backstop. `research.md *Notable Gaps* §G4` documents the Hermes regex caveat — lookbehind is unreliable on RN's JS engine — which is why the rule shape is restricted up front. `spec §6.RD-1` formalises the migration-on-read/send (not bulk re-write) decision so the rule set is hot-fixable without write-amplification or value loss.

### AD-4 — Kind-scoped retention: preference long, fact 30-min wall-clock TTL, story-state activity-scoped

**Decision.** Three retention regimes encoded by the `kind` enum:

- `kind = preference` — **never auto-expires**; survives until factory reset.
- `kind = fact` — **30-minute wall-clock TTL since `last_accessed_at`** (`spec §6.RD-3`). The sweep `sweepExpiredFacts(now?)` runs (a) once at db-singleton init (right after the WAL/foreign_keys PRAGMAs) and (b) as the first step of every `buildMemoryEnvelope(…)` call.
- `kind = story-state` — activity-scoped; deleted by an explicit `clearStoryState(activityId)` API that filters on the at-rest `activity_tag` column. The trigger lives in a future activity-modes feature (010); this feature only exposes the API.

The `last_accessed_at` column is bumped to `now` for every snippet that *enters* an envelope build (so recently-used facts get a fresh 30-minute lease, matching the "session-while-active" intent in `architecture.md §6.1`).

**Rationale.** `architecture.md §9 AP-01` (parasocial-attachment compensating controls) lists "limited durable memory" as one of the named mitigations; kind-scoped retention is the on-device realisation. `architecture.md §6.1` retention column hard-locks the three regimes. The wall-clock TTL (vs. `AppState` hooks) is `spec §6.RD-3`: deterministic, jest-testable with a fixed `now`, and resilient to long iOS backgrounding where lifecycle events are unreliable.

### AD-5 — Memory-envelope builder: shared-types `validateMemoryEnvelopeSize`, deterministic trim ordering, never drops `preference`

**Decision.** `buildMemoryEnvelope({ companionId }): Promise<MemoryRecord>` (in `apps/mobile/src/memory/envelope/`) is the sole producer of the `memory_envelope` payload. It:

1. Calls `sweepExpiredFacts()` (AD-4 second trigger).
2. Loads the active companion + the singleton child profile (`'self'`).
3. Loads candidate snippets ordered by `(kind_priority ASC, last_accessed_at DESC, id ASC)` where `kind_priority = preference: 0, story-state: 1, fact: 2`.
4. Runs the AD-3 send-site redactor; drops rows that fail the current rule set (counted for diagnostics but not deleted).
5. Greedily appends snippets into the envelope until **either** the count would exceed **64** **or** `validateMemoryEnvelopeSize(remaining)` (imported from `imaginary-friend-shared-types`) would return false — stopping on first overflow.
6. Updates `last_accessed_at = now` for snippets that entered the envelope.
7. Returns a `MemoryRecord` parsed against the shared-types schema (strip-on-read per AD-2).

**Crucially, the size check is delegated to the shared-types helper, never re-implemented locally** — directly addressing `research.md *Notable Gaps* §G5` ("`validateMemoryEnvelopeSize` is NOT called by `KidSafeRequest` parsing — the 32 KB cap is only checked by the standalone helper"). Tie-breaking on `id ASC` is deterministic because UUID v7 (AD-8) makes `id` effectively a creation-time secondary sort (`research.md *Notable Gaps* §G12`).

**Rationale.** `architecture.md §5 *Request envelope* — Size cap` requires `≤ 64 entries OR ≤ 32 KB serialised`. Centralising the cap on the shared helper means a future bump (e.g., 96 entries) is a single shared-types PR with no mobile drift. Stable ordering is required so the trim function (AD-6) and the build function agree on which snippets are "highest value" — without it, a 413 retry could ship an envelope of different shape than the gateway expected.

### AD-6 — 413 + `prune_memory` cue handling: a single shared trim function

**Decision.** A single function `trimForOverflow({ companionId }): Promise<MemoryRecord>` implements the deletion-side ordering shared by both the gateway-413 retry path AND the proactive `prune_memory` SSE cue handler:

1. Load snippets ordered by `(kind_priority DESC, last_accessed_at ASC, id ASC)` — i.e., **lowest-value, oldest first** (the exact reverse of AD-5's append order).
2. Delete snippets one at a time until `validateMemoryEnvelopeSize(remaining)` returns true.
3. **Never** delete a `kind = preference` row. If the only remaining snippets are preferences and the envelope still exceeds the cap (rare; would require >64 preferences or >32 KB of preferences), return the trimmed envelope as-is and surface a typed `MemoryStoreError("preferences_over_cap")` for in-process logging (the caller — feature 008 — renders a kid-friendly fallback per `architecture.md §7 *Error handling*`). **Naming note:** the error type is `MemoryStoreError("preferences_over_cap")` to match `spec.md F-13 step 3` / `AC-33` verbatim; no new error class is introduced.
4. Rebuild and return the resulting `MemoryRecord`.

The function is reused verbatim by both code paths so the deletion ordering can never drift between them.

**Rationale.** `architecture.md §5 *Request envelope* — Size cap` defines the 413 + `prune_memory` contract literally: "oldest `kind=fact`, then activity-scoped `story-state`, never `kind=preference`". A single function is the only way to guarantee the two paths share the exact same stable ordering. The `preferences_over_cap` ceiling acknowledges the rare-but-possible case without violating the "never delete preferences" hard rule.

### AD-7 — Factory-reset control: dev-mode-only via `__DEV__`; production = supervised-demo posture

**Decision.** `memoryStore.factoryReset()` is always exported from the public surface (the future Parent app will call it) and performs `closeAsync()` → `deleteDatabaseAsync('imaginary-friend.db')` → re-run the AD-1 bootstrap. The **UI affordance** (the "Factory reset memory" button in `/gallery`) is **conditionally omitted** (not just hidden) when `__DEV__ === false`, so the button cannot be reached via accessibility traversal or `expo-router` deep-linking in release builds. The `Alert.alert` confirm dialog gates the destructive action in dev.

**Rationale.** `architecture.md §9 AP-22 *Right-to-be-forgotten* — Operational caveat`: "no end-user-initiated delete UI exists at PoC scope. The supervised-in-person-demo posture (`vision.md A-03` strengthened) is the compensating control — devices remain on team-owned hardware throughout." `architecture.md §9 AP-11` lists "mobile durable memory is a single SQLite file and a single delete-button operation (developer-mode in MVP, parent-mode in the future Parent app)" as the canonical mitigation — AD-7 is the literal implementation of that line. The dev-mode factory-reset is the compensating control *for the team's own devices*; production stance is the supervised-demo posture. The `closeAsync` → delete → reopen sequence is mandatory because `expo-sqlite` caches connections per database name (`research.md *Notable Gaps* §G10`).

### AD-8 — IDs & crypto: hand-rolled RFC 9562 UUID v7 generator, seeded by `expo-crypto`

**Decision.** Implement a **~30-line hand-rolled RFC 9562 UUID v7 generator** in `src/memory/db/uuid.ts` that pulls its random bytes from `expo-crypto`'s `getRandomBytesAsync(16)` (or the sync equivalent — chosen by the Plan phase). `expo-crypto` is **not currently installed** in `apps/mobile/package.json` (`research.md *Notable Gaps* §G2`); the Plan phase MUST add a task that runs `npx expo install expo-crypto` per `spec NF-8`. `expo-crypto` is SDK-54-blessed (Expo first-party, no transitive ESM-only deps that would force a `jest.config.js` `transformIgnorePatterns` edit per `research.md *Notable Gaps* §G9`) and passes the AP-12 forbidden-pattern regex (`research.md *Recommendations* §4`). This single, well-scoped dependency add is preferred over `uuid ^11.x`, which would also need allowlist + transformIgnorePatterns work AND brings a non-Expo upstream.

**Rationale.** `architecture.md §10 OQ-04` requires UUID v7 (sortable high-bit-millisecond-timestamp) for export-friendliness. The shared-types `z.uuid()` accepts any RFC-9562 variant but does not police the version (`research.md *Shared-Types Schemas Available*`) — so the producer must commit to v7. Hand-rolling is justified because:

- **Exactly one** new dep (`expo-crypto`, SDK-aligned) versus two-plus for the `uuid` alternative; AP-12 allowlist satisfied (`research.md *Notable Gaps* §G2`).
- Zero changes to `jest.config.js` `transformIgnorePatterns` expected (Expo first-party module ships CJS-compatibly); the Plan phase MUST run the jest suite after install and append to `transformIgnorePatterns` only if a SyntaxError surfaces (`research.md *Notable Gaps* §G9`).
- The RFC 9562 v7 layout is ~30 LOC and easily unit-testable (assert version nibble, variant bits, monotonic high-bit timestamp on consecutive calls).
- If complications arise in implementation, `uuid ^11.x` remains the documented fallback per `spec R-5` — but the Plan phase should default to hand-rolled.

### AD-9 — Provider wiring: a getDb() singleton; no `DatabaseProvider` context; react-query/zustand reserved for other features

**Decision.** Export the database singleton via a `getDb(): Promise<SQLiteDatabase>` accessor from `src/memory/db/`. Do **not** mount a React Context `<DatabaseProvider>` in `app/_layout.tsx`; the public `MemoryStore` API (`src/memory/index.ts`) calls `getDb()` internally and feature 006 / 008 import the typed functions directly. `@tanstack/react-query` (already installed but unused per `research.md *Current Mobile Surface*`) is **reserved for feature 008**'s voice/cue streaming layer where its cache invalidation actually pays for itself. `zustand` (also installed, also unused) is **reserved for ephemeral UI state** in features 006/008 (e.g., "is the picker open"); the durable memory layer has no UI state of its own.

**Rationale.** A context provider buys nothing in this feature: the only callers are pure functions inside `src/memory/**` and consumers in 006/008 who can just `import { memoryStore } from '@/memory'`. Adding a provider now would force a `_layout.tsx` edit and a mount-order coupling with the existing `ThemeProvider`/`GestureHandlerRootView` (`features/002-mobile-foundation-and-design-system/intent.md §"Entry Point Migration"`) for zero behaviour gain. `research.md *Notable Gaps* §G11/§G14` flagged both observations independently; this AD records the decision to *not* eagerly consume them.

### AD-10 — Threading & async model: single-mutator, fully async over expo-sqlite v16 promise API

**Decision.** All database I/O is **async** and routed through the v16 promise API (`openDatabaseAsync`, `execAsync`, `runAsync`, `getFirstAsync`, `getAllAsync`, `withExclusiveTransactionAsync`, `closeAsync`, `deleteDatabaseAsync` per `research.md *Persistence Story*`). The synchronous mirrors (`runSync`, etc.) are **not used** because they block the JS thread on RN under Hermes (`research.md *Persistence Story* §"Sync vs async on RN / Hermes"`). The `MemoryStore` surface is uniformly `Promise<…>`. The **single-writer rule** (`spec NF-1`, restated by `CONTEXT.md §6` for downstream agents): there is exactly one SQLite connection, exactly one mutator entry point per table, and no worker thread, no second handle, no `useNewConnection: true` outside the factory-reset reopen. WAL mode provides reader-snapshot consistency during writes; that is the entire concurrency story. The fact/expiry sweep runs at app start (db-singleton init) AND as the first step of `buildMemoryEnvelope` (AD-4 second trigger). `buildMemoryEnvelope` returns `Promise<KidSafeRequest['memory_envelope']>`-compatible shape (i.e., a `MemoryRecord`).

**Rationale.** `research.md *Persistence Story* §"API drift"` warns the v14 WebSQL-shaped `db.transaction(tx => tx.executeSql(...))` API is gone; tutorials older than mid-2024 do not compile against v16. Using the async promise API consistently keeps the JS thread free for the §1 streaming voice-loop hot path (latency budget per `architecture.md §1` and `vision.md SM-04`). The single-mutator rule (called out explicitly in `CONTEXT.md §6 — Downstream phase guidance / Intent`) prevents the Plan phase from accidentally introducing a worker thread or a second SQLite handle that would re-create the kind of races the WAL contract is supposed to eliminate.

---

## Module Boundaries

The feature lands as a single self-contained tree under `apps/mobile/src/memory/`. **Boundary level only** — the Plan phase produces file-by-file detail.

```
apps/mobile/src/memory/
├── db/                  # AD-1, AD-10 — sqlite singleton, PRAGMAs, bootstrap, schema DDL, UUID v7 helper (AD-8)
├── repo/                # AD-2 — companion / child-profile / memory-snippet typed CRUD; shared-types parse-on-return boundary
├── redactor/            # AD-3 — pure regex pipeline + frozen rule registry + REDACTOR_VERSION constant
├── envelope/            # AD-5, AD-6 — buildMemoryEnvelope, trimForOverflow, size-cap delegation to shared-types
├── cues/                # AD-6 — prune_memory SSE cue handler (wraps trimForOverflow with the no-retry semantics)
├── factory-reset/       # AD-7 — closeAsync → deleteDatabaseAsync → re-bootstrap
├── index.ts             # Public surface — the MemoryStore API contracted in spec §5.B
└── __tests__/           # Jest specs — coverage per "Test Strategy" below
```

> **Touch zone:** `apps/mobile/src/memory/**` plus a single dev-only section appended to `apps/mobile/app/(root)/gallery.tsx` (AD-7 UI). No edits to `_layout.tsx`, root config, `packages/shared-types/**`, or any other workspace. (`CONTEXT.md §3` *Files this feature is allowed to touch*.)

> **No file-level detail** here intentionally — Plan owns the file map. The folder shape exists to make the AD-to-module mapping legible and to lock the public surface (`src/memory/index.ts`) as the only export point feature 006 / 008 / 010 / 011 import.

---

## Data Model Summary

The at-rest sqlite schema is the §6.1 entity set with diagnostic columns added per `spec §6.RD-4` and stripped on read (AD-2). Citations: `architecture.md §6.1`, `spec §6.RD-4`.

### `companions`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | TEXT | PK | UUID v7 (AD-8) |
| `archetype` | TEXT | NOT NULL, CHECK ∈ {pip,mochi,violet,sunny,minty} | maps to shared-types `Companion.archetype` |
| `display_name` | TEXT | NOT NULL | maps to shared-types `Companion.display_name` |
| `accent_overrides` | TEXT | nullable | JSON-encoded `Record<string,string>` — TEXT, not BLOB (export-friendly) |
| `created_at` | TEXT | NOT NULL | ISO-8601 UTC w/ offset |
| `schema_version` | INTEGER | NOT NULL DEFAULT 1 | diagnostic, stripped on read |

### `child_profiles`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | TEXT | PK | sentinel `'self'` (single-child per device, `vision.md A-12`); stripped on read |
| `first_name` | TEXT | nullable | shared-types `ChildProfile.first_name` |
| `birthday_month` | INTEGER | nullable, CHECK 1..12 | half of shared-types `ChildProfile.birthday` |
| `birthday_day` | INTEGER | nullable, CHECK 1..31 | other half; **no `birthday_year` column ever** per §6.1 PII rule |
| `favorite_color` | TEXT | nullable | shared-types `ChildProfile.favorite_color` |
| `favorite_toy` | TEXT | nullable | shared-types `ChildProfile.favorite_toy` |
| `interests` | TEXT | NOT NULL DEFAULT `'[]'` | JSON-encoded string array — TEXT, not BLOB |
| `schema_version` | INTEGER | NOT NULL DEFAULT 1 | diagnostic, stripped on read |

### `memory_snippets`
| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | TEXT | PK | UUID v7 (sortable, AD-8) |
| `companion_id` | TEXT | NOT NULL, FK → companions(id) ON DELETE CASCADE | at-rest only, stripped on read |
| `child_profile_id` | TEXT | NOT NULL DEFAULT `'self'`, FK → child_profiles(id) ON DELETE CASCADE | at-rest only |
| `kind` | TEXT | NOT NULL, CHECK ∈ {preference,fact,story-state} | shared-types `MemorySnippet.kind` |
| `content` | TEXT | NOT NULL | **post-redaction** — raw never persisted (`NF-5`, AD-3) |
| `created_at` | TEXT | NOT NULL | ISO-8601 UTC |
| `expires_at` | TEXT | nullable | ISO-8601 UTC; NULL for `preference`, `created_at + 30 min` for `fact`, NULL until clear-time for `story-state` |
| `last_accessed_at` | TEXT | NOT NULL | initialised to `created_at`; bumped on envelope inclusion; **the TTL sweep key** (AD-4) |
| `redactor_version` | INTEGER | NOT NULL | diagnostic only — does NOT drive send-time guarantee (AD-3) |
| `activity_tag` | TEXT | nullable | NULL for `preference`/`fact`; the `activity_id` for `story-state` |
| `schema_version` | INTEGER | NOT NULL DEFAULT 1 | diagnostic, stripped on read |

### Indexes & meta

- Composite index on `(companion_id, kind, last_accessed_at)` — supports the AD-4 sweep and the AD-5 build-order query.
- Single-column index on `(activity_tag)` — supports `clearStoryState` (AD-4 third regime).
- A `meta(key TEXT PRIMARY KEY, value TEXT)` key-value table stores `db_schema_version` (initialised to `1`); a stub migration switch reads it on every bootstrap so future increments land as additive ALTERs without re-architecting (`spec F-2`).

All columns are TEXT, INTEGER, or NULL — no BLOB anywhere — and every row carries `schema_version: int`, satisfying the export-friendliness rules in `architecture.md §10 OQ-04` and `spec §6.RD-4`.

---

## Error Model

All errors are **structured typed objects** with a `code` discriminator and an optional `cause`. Strings as error vehicles are forbidden. The taxonomy:

| Error code | When | Maps to / handled by |
|---|---|---|
| `DbInitError` | `openDatabaseAsync` fails, or a PRAGMA returns unexpected state (e.g., `journal_mode != 'wal'` after the set) | unrecoverable at the feature boundary; surfaces to the caller for a "the magic is sleeping" kid-friendly fallback in feature 008 (per `architecture.md §7 *Error handling*`) |
| `SchemaBootstrapError` | `CREATE TABLE IF NOT EXISTS` block fails or the migration stub encounters an unknown `db_schema_version` | same as above |
| `RedactorError` | thrown by the redactor only on internal contract violation (e.g., a rule definition is malformed at module init); a normal "input matched a rule" is **not** an error — it returns `{ ok: false, categories: [...] }` per AD-3 | logged + treated as a unit-test gate (would only fire in development) |
| `WriteRejectedRedaction` | `writeSnippet` called with content the write-site redactor rejects | non-fatal; returns `{ ok: false, reason: 'redacted', categories }` per `spec §5.B` `WriteResult` — caller (e.g., feature 006/008/010) renders a "let's keep some things just for grown-ups" companion line |
| `EnvelopeTooLargeError` | `buildMemoryEnvelope` cannot produce an under-cap envelope even after the in-build greedy trim (theoretical — would only occur if no rows fit) | maps to gateway HTTP 413 `{ refusal_reason: "memory_envelope_too_large" }` per `architecture.md §5 *Request envelope*`; the caller surfaces the canonical refusal copy |
| `MemoryStoreError("preferences_over_cap")` | `trimForOverflow` reduced to preference-only and the envelope still exceeds 64/32KB (AD-6 step 3) | non-fatal; the trimmed envelope is returned; the error is in-process-logged for diagnostics; feature 008 renders a kid-friendly fallback |
| `MemoryStoreError("companion_not_found")` | `buildMemoryEnvelope({ companionId })` invoked with an id not in `companions` | fatal at the call site; caller (feature 008) treats as a programmer error |
| `ValidationError` | a zod parse of an at-rest row OR a public-API input fails | unrecoverable at the boundary — indicates a schema-drift bug; logged + thrown |
| `FactoryResetError` | `closeAsync` / `deleteDatabaseAsync` / re-bootstrap fails inside `factoryReset()` | wraps the underlying cause; surfaces typed to the dev-mode caller (AD-7) |

All errors are caught at the `MemoryStore` boundary and either translated into a `WriteResult` discriminated-union return (for routine refusals) or thrown as typed errors (for boundary violations). No `console.error("…")` with a bare string anywhere. In-process logging only (`architecture.md §7 *Logging*`, `NF-10`).

---

## Test Strategy at the Architectural Level

Coarse posture — the Plan + Tasks phases produce specific test files and case lists.

- **Unit (jest, mobile)** — Pure-logic surfaces are unit-tested without touching SQLite:
  - **Redactor** (`AD-3`) — positive + negative samples per category; Hermes-safe regex shape verified at test time; `REDACTOR_VERSION` stamping confirmed.
  - **UUID v7** (`AD-8`) — version/variant nibbles correct, high-bit millisecond timestamp monotonic over a tight loop, RFC-9562-conformant.
  - **Trim ordering** (`AD-6`) — given a synthetic snippet array, the deletion sequence matches `(kind_priority DESC, last_accessed_at ASC, id ASC)` and never selects `preference`.
  - **Envelope sizing** (`AD-5`) — delegation to `validateMemoryEnvelopeSize` is verified (no local size math).

- **Integration (jest, mobile)** — Storage-bound logic runs against `expo-sqlite`. Per `research.md *Test Infrastructure* §"apps/mobile — jest"`, the native binding cannot load under jest, so a mock for `expo-sqlite` is added (an in-memory map-backed fake matching the v16 `SQLiteDatabase` shape, or a real in-memory `:memory:`-equivalent if `jest-expo` supports it — the Plan phase confirms). Coverage:
  - Bootstrap idempotency (run twice, second is a no-op — `spec NF-2`).
  - Foreign-key cascade on companion delete.
  - Round-trip CRUD for all three entity types with at-rest columns confirmed stripped on read.
  - Send-site redaction drops simulated "older rule set" rows from the envelope without DB delete.
  - Wall-clock fact-sweep against a fixed `now` argument.
  - `factoryReset()` close → delete → reopen → empty round-trip.

- **No React-Native UI tests for this feature**, with one exception: a smoke test that the `/gallery` dev-mode "Factory reset memory" section is **rendered when `__DEV__ === true` and omitted when `__DEV__ === false`** (AD-7) — implemented as a Jest test that mocks the global before requiring the screen module.

- **Cross-package** — `imaginary-friend-shared-types` is vitest-tested separately (`research.md *Test Infrastructure* §"packages/shared-types"`). This feature depends on those tests passing — particularly `memory.test.ts` and `turn-envelope.test.ts` (the `validateMemoryEnvelopeSize` contract). The Plan phase notes this as a CI gate, not a re-test obligation here.

- **Existing CI baseline must remain green** — `pnpm -F imaginary-friend-mobile typecheck | lint | test | dep-allowlist` per `AC-37..AC-41`. No new dep is added beyond the AD-8 hand-rolled UUID v7 (which has no third-party footprint), so the AP-12 gate remains a no-op for this feature.

---

## Out-of-Scope (Explicit)

- **Companion picker UI** — feature 006 owns the picker, naming, and accent-overrides surface; this feature exposes only `upsertCompanion`.
- **Voice loop / mic capture / SSE consumption / HTTP retry semantics** — feature 008; this feature exposes only `buildMemoryEnvelope` + `trimForOverflow` + the `prune_memory` cue *handler module* (the SSE *dispatcher* lives in 008).
- **Gateway code, system-prompt assembly, moderation, audit log** — features 003 / 004 / 007.
- **Activity-mode shells** — feature 010 is the trigger for `clearStoryState(activityId)`; this feature only exposes the API.
- **Multi-child schema, multi-companion-active-at-once UX, cloud sync, cross-device migration** — out of MVP per `vision.md Q-05` + `vision.md A-12`. The schema is *export-friendly* (AD-2, `architecture.md §10 OQ-04`) so these can land later as **additive** migrations without a painful rewrite.
- **End-user / parent-initiated delete UI in shipping builds** — out of MVP per `architecture.md §9 AP-22 *Operational caveat*`; future Parent-app project owns this.
- **Bulk re-redaction migration on `REDACTOR_VERSION` bump** — explicitly rejected per `spec §6.RD-1` (migration is on read/send via AD-3, not bulk re-write).
- **Vector embeddings or opaque-blob columns** — disallowed by `spec §6.RD-4` to preserve export-friendliness; `sqlite-vec` (mentioned in `research.md *Persistence Story*`) is documented as a possible future side-table only.
- **A `<DatabaseProvider>` React context or react-query/zustand wiring** — explicitly deferred per AD-9 (not needed for MVP; reserved for features 008/006).

---

## Slice Strategy (Coarse — Structure phase will refine)

Five vertically independent slices, matching `feature-map.md` L210–216 and `CONTEXT.md §6 → Plan-phase guidance`. Each slice is end-to-end testable in jest.

1. **S1 — DB foundation, schema bootstrap, factory-reset.** AD-1 + AD-2 (DDL only) + AD-7 + AD-8 + AD-10. Stands up `getDb()`, the PRAGMAs, the four `CREATE TABLE IF NOT EXISTS` blocks, the meta-table migration scaffold, the UUID v7 helper, and `factoryReset()`. Tests: bootstrap idempotency, foreign-key cascade, factory-reset round-trip, UUID v7 conformance.

2. **S2 — Repos (typed CRUD).** AD-2 (read/write side). Implements `upsertCompanion` / `getCompanion` / `listCompanions` / `getChildProfile` / `patchChildProfile` / `writeSnippet` (without redactor wiring yet — stubbed) / `listSnippets` / `deleteSnippet`. Tests: round-trips with at-rest columns stripped on read, shared-types parsing on the return path, FK enforcement.

3. **S3 — Redactor (pure module + write-site wiring).** AD-3 first pass. Lands the rule registry, `REDACTOR_VERSION`, the pure `redact(...)` function, the Hermes-safe regex restrictions, and wires the write-site call inside `writeSnippet` (so S2's stubbed redactor becomes real). Tests: AC-10..AC-17 (positive + negative per category, `redactor_version` stamping, write-rejection means zero rows inserted).

4. **S4 — Envelope builder + size cap + send-site redaction.** AD-5 + AD-3 second pass + AD-4 facts sweep wired into the build. Lands `buildMemoryEnvelope`, the AD-5 stable ordering, the `validateMemoryEnvelopeSize` delegation, the send-site redactor pass with drop-but-don't-delete semantics, and the `last_accessed_at` bump. Tests: AC-18..AC-19 (send-site drop without DB delete), AC-26..AC-28 (size cap), AC-22 (sweep runs before build).

5. **S5 — Trim policy + `prune_memory` cue handler + AD-4 final wiring.** AD-6 + AD-4 (clearStoryState + the app-start sweep trigger). Lands `trimForOverflow` with the never-delete-preferences guarantee, the `prune_memory` cue handler that wraps it, `clearStoryState(activityId)`, the at-app-start `sweepExpiredFacts()` invocation, and the AD-7 dev-mode `/gallery` UI section. Tests: AC-20..AC-25 (retention + clear), AC-29..AC-33 (trim ordering + preferences-over-cap), AC-34..AC-36 (factory-reset UI gating).

Slice boundaries respect the single-mutator rule (AD-10) — each slice ships through the same `getDb()` singleton and the same `MemoryStore` barrel.

---

## Risks Inherited from Research

Per `research.md §"Notable Gaps / Risks"`, only the medium-or-higher findings relevant to this feature's scope are restated, each with the AD that addresses it.

| Research finding | Severity | Addressed by |
|---|---|---|
| **G1 — no SQLite code, no migration framework, no PRAGMA setup exists** | high | **AD-1** stands up the singleton + WAL/foreign_keys/synchronous PRAGMAs + the migration-scaffold stub in S1. |
| **G2 — no UUID generator installed** | high | **AD-8** ships a hand-rolled RFC 9562 v7 generator seeded by `expo-crypto` — zero new ESM deps. |
| **G4 — no redaction utility; Hermes regex caveat (no reliable lookbehind)** | high | **AD-3** is the redactor design and constrains regex shape to non-capturing groups + forward lookahead only; jest unit tests exercise the same patterns the Hermes runtime will see. |
| **G5 — `validateMemoryEnvelopeSize` not called by `KidSafeRequest.parse`** | high | **AD-5** delegates the 32 KB size check to the shared-types helper as a mandatory builder step; no local re-implementation. |
| **G7 — no client-side SSE consumer / fetch wrapper / retry primitive** | medium | Out of scope (feature 008). This feature exposes the *trim function* (`trimForOverflow`) and a *cue handler module* with the right semantics so 008 can wire it without re-deciding the deletion ordering. |
| **G8 — jest vs vitest runner asymmetry** | medium | Mitigated by feature boundary: the size-helper + schemas live in shared-types (vitest); the redactor + storage + envelope builder live in mobile (jest). No utility is authored to run in both. |
| **G9 — `transformIgnorePatterns` is a closed allow-list; new ESM deps break jest** | medium | **AD-8** avoids the new ESM dep entirely by hand-rolling UUID v7 — `transformIgnorePatterns` does not need to change. |
| **G10 — `SQLiteDatabase` connection cache is global per name** | medium | **AD-7** explicitly closes the connection before `deleteDatabaseAsync` and re-opens (which re-hits the cache with a fresh underlying handle). No `useNewConnection: true` is used outside this single re-open path. |
| **G6 — `KidSafeRequest.audio_chunk = z.instanceof(Uint8Array)` deviates from architecture spec** | medium | Out of scope (this feature does not handle audio). Flagged here only so a future feature-008 reviewer doesn't re-litigate. |

Low-severity findings (G3 SHA-256 helper, G11 provider context, G12 UUID-version laxity, G13 polyfill, G14 zustand/react-query unused, G15 `expo-sqlite/kv-store`) are either out of scope, already addressed by AD-9, or implicitly subsumed by AD-8.

The feature-level risks `R-1`..`R-6` in `spec §11` are inherited unchanged; this Intent does not contradict any of them and the AD set above is the architectural realisation of their mitigations.

---

## Reviewer Findings

### Intent gate — spec-review + code-review (autopilot, 2026-05-10)

**Result:** patched-and-passed. The high-severity code-review finding (AD-8 wording: claimed `expo-crypto` was already installed) was a documentation contradiction with `spec.md NF-8` (which already mandates `npx expo install expo-crypto`). AD-8 has been rewritten in this artifact to state the install requirement explicitly and route it as a Plan-phase task. The medium-severity spec-review finding (`TrimImpossibleError` vs. `MemoryStoreError("preferences_over_cap")`) has been corrected verbatim in AD-6 step 3 and the Error Model row.

| Sev | Source | Location | Finding | Resolution |
|---|---|---|---|---|
| high | code-review | AD-8 | Claimed `expo-crypto` already installed; it is absent from `apps/mobile/package.json`. | **Patched.** AD-8 now states `expo-crypto` is a Plan-phase install via `npx expo install expo-crypto` per spec NF-8. Plan MUST add that task. |
| medium | spec-review | AD-8 + Test Strategy | "Zero new deps" contradicted spec NF-8. | **Patched** in AD-8 rewrite above. |
| medium | spec-review | AD-6 step 3 + Error Model | Used `TrimImpossibleError` instead of spec's `MemoryStoreError("preferences_over_cap")`. | **Patched** at both call sites. |
| medium | code-review | jest transformIgnorePatterns | `expo-crypto` may need pattern update. | **Forwarded to Plan**: AD-8 now requires Plan to run jest after install and append to `transformIgnorePatterns` only if SyntaxError surfaces. |
| low | spec-review | AD-6 step 4 | Missing `last_accessed_at = now` bump on survivors per spec F-13 step 4. | **Forwarded to Plan** (binding contract; AD-6 references AD-5 step 6 which already specifies the bump). |
| low | spec-review | AD-5 step 2 | Missing "missing → empty `ChildProfile.partial()`" fallback per spec F-10 step 3. | **Forwarded to Plan** (binding contract; spec F-10 step 3 is authoritative). |
| low | spec-review | API zod refinement | No AD covers F-12 `story-state without activityId` zod refinement. | **Forwarded to Plan**: implement as a zod refinement at the public `MemoryStore` write boundary. |
| low | spec-review | Data Model Summary | Missing F-2 step 4 literal `// future migrations land here` comment requirement. | **Forwarded to Plan**: preserve comment verbatim in migration scaffold. |
| low | code-review | AD-2 strip-on-read | No enforcement mechanism specified. | **Forwarded to Plan**: every repo getter MUST call shared-types `.parse()` before returning. |

Gate status: **passed** (high-severity blocker resolved in-place; remaining mediums resolved or forwarded; lows forwarded). Recorded in `review-gates.yaml`.
