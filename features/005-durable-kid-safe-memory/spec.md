# Feature 005 · Durable Kid-Safe Memory — Specification

| Field        | Value                                                                                                |
|--------------|------------------------------------------------------------------------------------------------------|
| **Feature**  | 005 · durable-kid-safe-memory                                                                        |
| **Project**  | 003-imaginary-friend                                                                                 |
| **Package**  | `imaginary-friend-mobile` (`apps/mobile`)                                                            |
| **Touch zone** | `apps/mobile/**` only — no gateway code, no shared-types changes, no companion picker, no voice loop |
| **Phase**    | 4 — Feature CLARIFY → produces `spec.md`                                                              |
| **Status**   | Clarified — ready for Research                                                                       |
| **Authored by** | crispy-clarify (autopilot, chained from project-level orchestrator)                              |
| **Date**     | 2026-05-10                                                                                           |

---

## 1. Overview

Feature 005 stands up the **per-device, kid-safe persistent memory layer** in the Expo mobile app. It is the on-device realisation of architecture.md **§6.1 *Mobile — Durable Kid-Safe Memory***, the producer of the **`memory_envelope`** that every `POST /v1/turn` request envelope (architecture.md §5) ships to the gateway, and the architectural realisation of `vision.md TH-01`'s "remembers the child's name, interests, and preferences within a kid-safe envelope".

Concretely, this feature delivers:

1. An **`expo-sqlite` WAL-mode database** in app-private storage (`Companion`, `ChildProfile`, `MemorySnippet` tables), with the on-the-wire row shapes governed by `imaginary-friend-shared-types` (feature 001) and at-rest-only diagnostic columns added by this feature.
2. A **PII redactor** (regex rule set, versioned) that runs **at every write site AND immediately before envelope-send** — the §5 PII-free contract is a send-time guarantee, not a write-time guarantee (architecture.md §5 *PII redaction guarantee*).
3. **Kind-scoped retention** — `preference` (long-lived), `fact` (30-min wall-clock TTL since `last_accessed_at`), `story-state` (activity-scoped, cleared by an explicit `clear_story_state(activity_id)` API).
4. A **`memory_envelope` builder** that assembles a `MemoryRecord` for the active companion + child profile, honouring the **§5 size cap** (≤ 64 entries OR ≤ 32 KB serialised JSON, whichever hits first).
5. A **deterministic 413-on-overflow trim policy** plus a **`prune_memory` cue handler** that re-trims proactively when the gateway hints at it.
6. A **dev-mode factory-reset control** that wipes the entire DB file — the §9 AP-22 (right-to-be-forgotten) compensating control for MVP, alongside the supervised-in-person-demo posture (`vision.md A-03` strengthened).

This feature is the **direct prerequisite of feature 006 (companion picker)** and the producer of the envelope shape consumed by **feature 008 (mobile voice client)**. It does NOT touch the gateway, does NOT redefine any schema owned by feature 001, and does NOT design any companion-picker or voice-loop UX.

---

## 2. Goals

- **G-01** — Establish the per-device `expo-sqlite` (WAL-mode) database and its `Companion`, `ChildProfile`, `MemorySnippet` tables, mapped row-for-row to the shared-types schemas (feature 001) plus the at-rest-only diagnostic columns documented in §5.
- **G-02** — Provide a synchronous, type-safe TypeScript API surface (`memoryStore`) for read/write/query/delete of all three entity types, used by feature 006 (picker writes) and feature 008 (voice-loop reads via the envelope builder).
- **G-03** — Implement the PII redactor (regex pass for the architecture.md §6.1 categories) and run it at **both** the write site **and** the pre-envelope-send site, with a `redactor_version: int` constant that travels with each row for diagnostics.
- **G-04** — Implement kind-scoped retention with a deterministic wall-clock TTL sweep for `kind=fact` (≥ 30 min since `last_accessed_at`) that runs at app start AND immediately before envelope build.
- **G-05** — Implement the `buildMemoryEnvelope({ companionId })` builder that emits a `MemoryRecord` (per shared-types schema) honouring the §5 size cap; reject (or proactively trim) if the cap is violated.
- **G-06** — Implement the deterministic 413-on-overflow trim policy and the `prune_memory` cue handler with the exact ordering documented in §5 of this spec.
- **G-07** — Implement a dev-mode-gated factory-reset control (UI button in the existing `/gallery` screen, gated by `__DEV__`) that wipes the SQLite file.
- **G-08** — Ship the feature behind the existing CI baseline (`pnpm typecheck` / `lint` / `test` / `dep-allowlist`) with Jest unit tests covering the redactor rule set, the size-cap enforcement, the trim ordering, the TTL sweep, and the factory-reset wipe.
- **G-09** — Keep the at-rest schema **export-friendly** for the future Parent-app project (UUID v7 ids, no opaque blobs, no opaque vector embeddings, JSON-serialisable column types, every row carries a `schema_version: int`).

---

## 3. Non-Goals

- **Companion picker UI** — feature 006 owns the picker, naming, accent-overrides UX. This feature only exposes the `memoryStore.upsertCompanion(...)` API the picker will call.
- **Voice loop / mic capture / SSE consumption** — feature 008. This feature only exposes `buildMemoryEnvelope(...)` and the 413/`prune_memory` handlers that the voice-loop client invokes.
- **Gateway code, system-prompt assembly, moderation, audit log** — features 003/004/007.
- **Activity-mode shells** — feature 010. This feature exposes `clear_story_state(activity_id)` so a future activity-mode feature can call it; we do not call it from anywhere in this feature (no activity exists yet).
- **Redefining or extending shared zod schemas** — feature 001 is authoritative. The at-rest sqlite schema may carry **additional diagnostic columns** (e.g., `redactor_version`, `schema_version`, `last_accessed_at`, `companion_id` foreign key) that are stripped before the row enters `memory_envelope.memory_snippets`. No PR against `packages/shared-types` is opened by this feature.
- **End-user-initiated delete UI in shipping builds** — out of MVP scope per architecture.md §9 AP-22 *Operational caveat*. The supervised-in-person-demo posture is the production stance; the dev-mode factory-reset is the compensating control for the team's own devices and is owned by the future Parent-app project.
- **Cloud sync, cross-device replication, vector embeddings, opaque blobs** — out of scope per `vision.md Q-05` (locked per-device-local) and §5 export-friendliness rules.
- **Backfill / bulk re-redaction migration** when the redactor rule set bumps — explicitly rejected (see Resolved Decision §6.RD-1). Migration is *on read/send*, not bulk re-write.

---

## 4. User Stories

### US-01 (TH-01 slice) — The companion remembers me across sessions

> As a **child user (age 4–10)**, I want my companion to remember my name, my favourite colour, and the things I told it I like, so the next time I open the app it greets me by name and asks about the things I told it I love — without an adult ever having to log me in.

**Scope for this feature:** the sqlite-backed `ChildProfile` and `MemorySnippet` rows survive app restarts; `buildMemoryEnvelope(...)` ships them on every turn. Rendering the welcome screen and using the data inside the model response is owned by features 006 / 008 / 011.

### US-02 (TH-06 slice) — Nothing PII-shaped ever leaves the device unredacted

> As a **parent watching the demo**, I want to be confident that even if my child blurts out our address or my last name, the app will not echo it back, will not store it verbatim, and will not send it to the OpenAI gateway.

**Scope for this feature:** the §6.1 redactor short-circuit-rejects PII-shaped tokens at write site **and** re-runs immediately before the envelope crosses the network boundary. The redactor `redactor_version: int` is written next to each snippet for diagnostics. The companion-side "let's keep some things just for grown-ups" copy is rendered by feature 006 / 008 — this feature returns a structured `RedactionResult` object that callers branch on.

### US-03 (TH-01 / AP-01 slice) — Kind-scoped retention so the model does not over-bond

> As the **architecture's AP-01 mitigation**, I want the persistent memory layer to keep long-term `preference` rows but expire transient `fact` rows on a wall-clock TTL and clear `story-state` rows when the activity ends, so the companion does not stockpile every single thing the child has ever mentioned.

**Scope for this feature:** TTL sweep at app start + pre-envelope-build for `kind=fact`; explicit `clear_story_state(activity_id)` API for `kind=story-state`; `kind=preference` never auto-expires. The activity-end *trigger* lives in feature 010 — this feature only exposes the API.

### US-04 (§5 slice) — The envelope never overflows the §5 cap, and the gateway can ask for a smaller one

> As the **gateway**, I want every `POST /v1/turn` envelope to be ≤ 64 entries AND ≤ 32 KB serialised so I can rate-limit and serve it cleanly. When I cannot — because the client over-sent — I want the client to obey my HTTP 413 by trimming oldest `kind=fact` first, then `kind=story-state`, never `kind=preference`, and retry once. I also want a way to tell the client "trim ahead of time" via a `prune_memory` cue.

**Scope for this feature:** the envelope builder enforces the cap pre-send; the 413 handler trims by the documented stable ordering and signals the caller (feature 008) to retry once; the `prune_memory` cue handler runs the same trim policy proactively.

### US-05 (§9 AP-22 slice) — Right-to-be-forgotten compensating control

> As a **dev / demo facilitator**, I want a one-tap "factory reset" button in the dev-mode gallery screen that wipes the entire on-device memory database, so I can reset between back-to-back demo participants without re-installing the app — and so the right-to-be-forgotten compensating control documented in architecture.md §9 AP-22 has a working implementation.

**Scope for this feature:** dev-mode-gated UI button in the existing `/gallery` screen (feature 002 already owns this screen), gated by `__DEV__`, that closes the SQLite handle, deletes the DB file, and re-initialises an empty database. Production builds do **not** show this button (per AP-22 *Operational caveat*).

---

## 5. Functional Requirements

### 5.A · Storage layer

**F-1 — `expo-sqlite` (WAL-mode) database in app-private storage**

A single SQLite database file `imaginary-friend.db` MUST be opened via `expo-sqlite` in **WAL mode** (architecture.md §3 *Database* row). The database lives in `expo-sqlite`-managed app-private storage on both iOS and Android (no manual `FileSystem.documentDirectory` path manipulation; `expo-sqlite`'s default storage location IS app-private and survives app restarts but is wiped on app uninstall). WAL mode MUST be enabled at open time via `PRAGMA journal_mode=WAL`. The database handle is a process-wide singleton exported from `apps/mobile/src/memory/database.ts`.

**F-2 — Schema bootstrap and migration**

On every database open, an idempotent bootstrap MUST:

1. Run `PRAGMA journal_mode=WAL`.
2. Run `PRAGMA foreign_keys=ON`.
3. `CREATE TABLE IF NOT EXISTS` for `companions`, `child_profiles`, `memory_snippets`, and `meta` (the latter is a `(key TEXT PRIMARY KEY, value TEXT)` key-value table used for storing the current `db_schema_version`).
4. Read `db_schema_version` from `meta`; if absent, write `1`. Future migrations are out of scope for this feature but the migration scaffold (read version → switch on version → run incremental ALTERs) MUST exist as a stub function with a `// future migrations land here` comment.

**F-3 — `companions` table (at-rest schema)**

| Column                | Type    | Constraints                                         | Notes                                                                                                                |
|-----------------------|---------|-----------------------------------------------------|----------------------------------------------------------------------------------------------------------------------|
| `id`                  | TEXT    | PRIMARY KEY                                         | UUID v7 string. Maps directly to shared-types `Companion.id`.                                                        |
| `archetype`           | TEXT    | NOT NULL CHECK IN (`pip`,`mochi`,`violet`,`sunny`,`minty`) | Maps directly to shared-types `Companion.archetype`.                                                                  |
| `display_name`        | TEXT    | NOT NULL                                             | Maps directly to shared-types `Companion.display_name`. (Length validated by zod on the way in/out, not by SQLite.)  |
| `accent_overrides`    | TEXT    | nullable                                             | JSON-serialised `Record<string,string>` matching shared-types `Companion.accent_overrides`. Stored as JSON text — not an opaque blob (export-friendliness, §6.RD-4). |
| `created_at`          | TEXT    | NOT NULL                                             | ISO-8601 UTC string with offset (`+00:00`). Matches shared-types `IsoTimestamp`.                                     |
| `schema_version`      | INTEGER | NOT NULL DEFAULT 1                                  | At-rest-only diagnostic column for export-friendliness (§6.RD-4). Stripped on read into shared-types `Companion`.    |

**F-4 — `child_profiles` table (at-rest schema)**

The shared-types `ChildProfile` schema does not declare an `id` field (the product is single-child-per-device per `vision.md A-12`). At rest we store a single canonical row keyed by a fixed sentinel `id = 'self'` so foreign keys and updates have a stable target.

| Column                | Type    | Constraints                                         | Notes                                                                                                                |
|-----------------------|---------|-----------------------------------------------------|----------------------------------------------------------------------------------------------------------------------|
| `id`                  | TEXT    | PRIMARY KEY                                          | Fixed sentinel value `'self'` (single-child-per-device per `vision.md A-12`). Not part of shared-types `ChildProfile`. **Stripped on read** before returning a shared-types `ChildProfile`. |
| `first_name`          | TEXT    | nullable                                             | Maps to shared-types `ChildProfile.first_name`.                                                                       |
| `birthday_month`      | INTEGER | nullable, CHECK between 1 and 12                     | Half of the shared-types `ChildProfile.birthday` object. **No `birthday_year` column ever** (architecture.md §6.1 PII rule).  |
| `birthday_day`        | INTEGER | nullable, CHECK between 1 and 31                     | Other half. Both day + month must be either both null or both non-null (enforced at the API layer, not in SQLite).    |
| `favorite_color`      | TEXT    | nullable                                             | Maps to shared-types `ChildProfile.favorite_color`.                                                                   |
| `favorite_toy`        | TEXT    | nullable                                             | Maps to shared-types `ChildProfile.favorite_toy`.                                                                     |
| `interests`           | TEXT    | NOT NULL DEFAULT `'[]'`                              | JSON-serialised string array. Maps to shared-types `ChildProfile.interests`.                                          |
| `schema_version`      | INTEGER | NOT NULL DEFAULT 1                                   | Diagnostic, stripped on read.                                                                                          |

**F-5 — `memory_snippets` table (at-rest schema)**

The shared-types `MemorySnippet` schema is `{ id, kind, content, created_at, expires_at }`. The at-rest sqlite row carries additional **diagnostic** columns that are **stripped on read** before the row enters a shared-types `MemorySnippet` (and therefore before it enters `memory_envelope.memory_snippets`):

| Column                | Type    | Constraints                                         | Notes                                                                                                                |
|-----------------------|---------|-----------------------------------------------------|----------------------------------------------------------------------------------------------------------------------|
| `id`                  | TEXT    | PRIMARY KEY                                          | UUID v7 string (sortable, export-friendly per OQ-04 / §6.RD-4). Maps to shared-types `MemorySnippet.id`.            |
| `companion_id`        | TEXT    | NOT NULL, FOREIGN KEY → `companions(id)` ON DELETE CASCADE | At-rest only. Stripped on read. Allows multi-companion futures while v1 stays single-companion-per-device.            |
| `child_profile_id`    | TEXT    | NOT NULL DEFAULT `'self'`, FOREIGN KEY → `child_profiles(id)` ON DELETE CASCADE | At-rest only. Always `'self'` in v1.                                                                                  |
| `kind`                | TEXT    | NOT NULL CHECK IN (`preference`,`fact`,`story-state`) | Maps directly to shared-types `MemorySnippet.kind`.                                                                   |
| `content`             | TEXT    | NOT NULL                                             | **Post-redaction.** Maps to shared-types `MemorySnippet.content`. Raw pre-redaction text is NEVER persisted.           |
| `created_at`          | TEXT    | NOT NULL                                             | ISO-8601 UTC string. Maps to shared-types `MemorySnippet.created_at`.                                                 |
| `expires_at`          | TEXT    | nullable                                             | ISO-8601 UTC string. Maps to shared-types `MemorySnippet.expires_at`. For `kind=fact` rows, set to `created_at + 30 min`; for `kind=preference`, NULL; for `kind=story-state`, set per `clear_story_state` semantics (NULL until activity ends; sweep by foreign-key/`activity_tag` at clear-time, see F-12). |
| `last_accessed_at`    | TEXT    | NOT NULL                                             | ISO-8601 UTC string. Initialised to `created_at`; updated whenever a row is included in a `memory_envelope` build. **The TTL sweep for `kind=fact` is keyed off this column, NOT `created_at`.** Stripped on read.  |
| `redactor_version`    | INTEGER | NOT NULL                                             | Version of the PII redactor rule set that produced `content` (see F-7). At-rest only; stripped on read but used by diagnostics. |
| `activity_tag`        | TEXT    | nullable                                             | At-rest only. NULL for `kind=preference` and `kind=fact`. Set to the `activity_id` that wrote the row for `kind=story-state`. The `clear_story_state(activity_id)` API deletes WHERE `activity_tag = ?`. |
| `schema_version`      | INTEGER | NOT NULL DEFAULT 1                                   | Diagnostic, stripped on read.                                                                                          |

Indexes: `(companion_id, kind, last_accessed_at)` for the TTL sweep + envelope-build sort, `(activity_tag)` for `clear_story_state`.

### 5.B · API surface (`memoryStore`)

**F-6 — Public API surface**

A single barrel export at `apps/mobile/src/memory/index.ts` exposes the public API. All inputs are validated against the shared-types zod schemas (feature 001) **before** they touch SQLite; all outputs are parsed against the same schemas before being returned (defence-in-depth against an at-rest column drifting from the wire shape).

```ts
// apps/mobile/src/memory/index.ts (illustrative)
export interface MemoryStore {
  // companions
  upsertCompanion(input: Omit<Companion, "id" | "created_at"> & { id?: string }): Promise<Companion>;
  getCompanion(id: string): Promise<Companion | null>;
  listCompanions(): Promise<Companion[]>;

  // child profile (singleton — sentinel id 'self')
  getChildProfile(): Promise<ChildProfile>;
  patchChildProfile(patch: Partial<ChildProfile>): Promise<ChildProfile>;

  // memory snippets
  writeSnippet(input: { companionId: string; kind: MemorySnippet["kind"]; content: string; activityId?: string }): Promise<WriteResult>;
  listSnippets(companionId: string): Promise<MemorySnippet[]>;            // returns AFTER stripping at-rest columns
  deleteSnippet(id: string): Promise<void>;
  clearStoryState(activityId: string): Promise<number>;                    // returns rows deleted

  // envelope builder + sweep
  buildMemoryEnvelope(input: { companionId: string }): Promise<MemoryRecord>;
  sweepExpiredFacts(now?: Date): Promise<number>;                          // returns rows deleted

  // 413 / prune_memory handler
  trimForOverflow(input: { companionId: string }): Promise<MemoryRecord>;  // applies the §5.D ordering, returns the trimmed envelope

  // factory reset (dev-mode only — see F-13)
  factoryReset(): Promise<void>;
}

export type WriteResult =
  | { ok: true; snippet: MemorySnippet }
  | { ok: false; reason: "redacted"; categories: RedactionCategory[] };

export type RedactionCategory =
  | "street_address"
  | "honorific_lastname"
  | "email"
  | "phone"
  | "age_with_year_of_birth";
```

The concrete implementation MAY use additional internal types and helpers; the surface above is the contract feature 006 and feature 008 will import.

### 5.C · PII redactor

**F-7 — PII redactor (regex rule set, versioned)**

A pure module at `apps/mobile/src/memory/redactor.ts` exports:

```ts
export const REDACTOR_VERSION = 1;
export type RedactionCategory =
  | "street_address" | "honorific_lastname" | "email" | "phone" | "age_with_year_of_birth";
export type RedactionResult =
  | { ok: true; text: string }
  | { ok: false; categories: RedactionCategory[] };

export function redact(input: string): RedactionResult;
```

The rule set covers (architecture.md §6.1, §9 AP-10, `domain-research.md §7 — PII leakage via durable memory`):

| Category                  | Pattern (illustrative; final regexes locked in Research / Plan phase) | Example matches                                              |
|---------------------------|-----------------------------------------------------------------------|---------------------------------------------------------------|
| `street_address`          | digit-run + space + capitalised word(s) + suffix in {Street, St, Ave, Avenue, Road, Rd, Lane, Ln, Drive, Dr, Boulevard, Blvd, Court, Ct, Way, Place, Pl} (case-insensitive) | "123 Maple Street", "1600 Pennsylvania Ave"                   |
| `honorific_lastname`      | one of {Mr., Mrs., Ms., Dr., Mx.} + capitalised word                  | "Mr. Henderson", "Mrs. Patel"                                |
| `email`                   | RFC-5322-lite local-part `@` domain with TLD                          | `family@example.com`                                          |
| `phone`                   | multiple international shapes — NANP `(NNN) NNN-NNNN`, dotted/dashed `NNN-NNN-NNNN`, `+E.164`, UK `+44 NNNN NNNNNN`, etc. | "(415) 555-1212", "+44 7700 900123"                          |
| `age_with_year_of_birth`  | "I'm `<small int>`" or "I am `<small int>`" + four-digit year nearby OR explicit `19YY`/`20YY` four-digit token | "I'm 7 and I was born in 2018", "born 2017"                  |

**Redactor contract:**

- The redactor returns `{ ok: false, categories: [...] }` if **any** rule fires; the caller MUST NOT persist the snippet content. The categories array is the structured signal for the caller's UI (e.g., a "let's keep some things just for grown-ups" companion line). The redactor does NOT silently scrub-and-keep the partial text in v1; it is a hard reject. (Rationale: a half-redacted snippet is harder to reason about than a clean reject + a parent-friendly fallback.)
- The redactor is **pure** (no side effects, no I/O, no clock reads) and is unit-tested with positive + negative samples for each category.
- `REDACTOR_VERSION` is the integer that gets stamped into the `memory_snippets.redactor_version` column when the snippet was last redacted. **Bumping `REDACTOR_VERSION` does NOT trigger a backfill** (per Resolved Decision §6.RD-1 — re-redaction happens at read/send-time on the current rule set).

**F-8 — Write-site redaction (the first of two passes)**

`memoryStore.writeSnippet(...)` MUST call `redact(content)` **before** any SQLite write. If the redactor returns `{ ok: false, ... }`, the function returns the same shape to the caller and writes nothing. If `{ ok: true, text }`, the function writes `text` (not the original input) into `memory_snippets.content` and stamps `redactor_version = REDACTOR_VERSION`.

**F-9 — Send-site redaction (the second, contractually required, pass)**

`memoryStore.buildMemoryEnvelope(...)` MUST run the **current binary's** `redact(...)` over each candidate snippet's `content` immediately before assembling the `memory_envelope`. If a row's content now fails redaction (e.g., the rule set has been hot-fixed in a newer app version since the row was originally written), that row is **dropped from the envelope** (not deleted from the DB — see §6.RD-1 for why). Dropped rows are counted and exposed via the builder's return shape for diagnostics; they are NOT surfaced to the child UI.

This is the architecture.md §5 *PII redaction guarantee* contractual hand-off point: **the request envelope as it crosses the network boundary contains no PII-shaped tokens by the current rule set, regardless of when the underlying rows were written.**

### 5.D · Envelope builder, size cap, and 413 / prune_memory

**F-10 — `buildMemoryEnvelope({ companionId })` (size cap enforcement)**

The builder MUST:

1. Run `sweepExpiredFacts()` (F-11) to remove TTL-expired `kind=fact` rows.
2. Load the active `companion` row (404 → throw `MemoryStoreError("companion_not_found")`).
3. Load the `child_profile` row (always present — sentinel `'self'`; if missing, return an empty `ChildProfile.partial()` shape).
4. Load all `memory_snippets` rows for the companion ordered by **`(kind_priority ASC, last_accessed_at DESC)`**, where `kind_priority` is `preference=0`, `story-state=1`, `fact=2` — i.e., highest-value preferences first, then story-state, then facts. Most-recently-accessed first within a priority class.
5. Run F-9 send-site redaction over each snippet's content; drop snippets that fail the current rule set.
6. **Stable-sort + greedily fit** snippets into the envelope under the §5 cap: starting with an empty array, append snippets in the order from step 4 until either (a) appending the next would push the count over **64** OR (b) appending the next would push the JSON-serialised byte length over **32 KB**. Stop on first overflow; the snippets that did not fit are **left in the DB** (they may fit the next turn after a sweep).
7. Update `last_accessed_at = now` for every snippet that DID enter the envelope (so the TTL clock for facts resets and recently-used preferences float to the top next turn).
8. Return a shared-types `MemoryRecord` (`{ companion, child_profile, memory_snippets }`) — all at-rest-only columns stripped, all rows zod-parsed against the shared-types schemas before return.

The `validateMemoryEnvelopeSize(...)` helper exported by `imaginary-friend-shared-types` (feature 001) MUST be used as the canonical size-check; this feature does NOT re-implement size math.

**F-11 — TTL sweep for `kind=fact`**

`memoryStore.sweepExpiredFacts(now?)` deletes every `kind=fact` row whose `last_accessed_at` is older than **30 minutes** (1800 seconds) before `now` (defaults to `new Date()`). The function:

- Runs on **app start** (the database singleton at first open invokes `sweepExpiredFacts()` once after WAL/foreign_keys pragmas are set).
- Runs **before every envelope build** (`buildMemoryEnvelope` calls it as step 1).
- Returns the number of rows deleted (for observability via in-process logging only — never exfiltrated, per architecture.md §7 *Logging*).

The 30-min wall-clock TTL is the **operationalisation of "session"** per Resolved Decision §6.RD-3 (lifecycle hooks are unreliable on iOS background-suspend; wall-clock is deterministic and testable).

**F-12 — `clear_story_state(activity_id)` API**

`memoryStore.clearStoryState(activityId)` deletes every `kind=story-state` row whose `activity_tag = activityId`. Returns the count of rows deleted. **No caller exists in this feature** — the function is exposed for feature 010 (activity modes) to call when an activity ends.

For symmetry: `writeSnippet({ kind: "story-state", activityId, ... })` REQUIRES the `activityId` argument and writes it into `activity_tag`. `writeSnippet({ kind: "story-state" })` without `activityId` MUST throw a typed validation error (zod refinement at the API boundary, not a SQLite constraint).

**F-13 — 413 / `prune_memory` trim policy**

A single function `memoryStore.trimForOverflow({ companionId })` implements the deterministic ordering shared by both the gateway-413 retry path AND the proactive `prune_memory` cue handler:

1. Load all snippets for the companion ordered by `(kind_priority DESC, last_accessed_at ASC)` — i.e., **lowest-value, oldest first** (reverse of F-10's preferred order). `kind_priority` mapping: `fact=2`, `story-state=1`, `preference=0`.
2. Delete snippets in that order **one at a time** until `validateMemoryEnvelopeSize(remaining)` returns true.
3. **Never** delete a `kind=preference` row in this function. If after deleting all `fact` and `story-state` rows the envelope is still over cap (rare; would require >64 preferences or >32 KB of preferences), return the trimmed envelope as-is and log a `MemoryStoreError("preferences_over_cap")` event for the caller; the caller (feature 008) renders a kid-friendly fallback per architecture.md §7 *Error handling*.
4. Update `last_accessed_at` on the surviving snippets the same way `buildMemoryEnvelope` does, then return the rebuilt `MemoryRecord`.

**Stable-sort criterion:** the `(kind_priority DESC, last_accessed_at ASC)` tuple is the deterministic ordering. Ties on both keys are broken by `id ASC` (UUID v7 is sortable, so `id` is effectively a secondary creation-time ordering).

**Caller contract (feature 008):**

- On HTTP 413 from `POST /v1/turn`: feature 008 calls `trimForOverflow({ companionId })`, then retries the turn **once**. A second 413 surfaces the kid-friendly fallback; do not retry again (no retry storm).
- On `event: cue` with `name: "prune_memory"` from the SSE stream: feature 008 calls `trimForOverflow({ companionId })` proactively (one pass, no retry — the cue is advisory, not a failure signal).

### 5.E · Dev-mode factory-reset control

**F-14 — Dev-only factory-reset button in `/gallery`**

The existing `/gallery` screen (owned by feature 002 — `apps/mobile/app/(root)/gallery.tsx`) gains a single new section at the bottom titled "**Developer · Memory**" that is rendered **only when `__DEV__` is true** (React Native standard global; equivalent to `process.env.NODE_ENV !== 'production'` on Metro bundles). The section contains:

- A `<FrostedCard>` with a `Text` body explaining "Wipes the local kid-safe memory database. Used for back-to-back demos."
- A pill-style button labelled "Factory reset memory" wired to a confirm dialog (`Alert.alert`) with two buttons: "Cancel" and "Reset". Tapping "Reset" invokes `memoryStore.factoryReset()`.

**F-15 — `memoryStore.factoryReset()` semantics**

`factoryReset()` MUST:

1. Close the open SQLite handle (via `expo-sqlite`'s `closeAsync()`).
2. Delete the underlying `imaginary-friend.db` file (and its `-wal` / `-shm` siblings) via `expo-sqlite`'s `deleteDatabaseAsync('imaginary-friend.db')`.
3. Re-open the database (the F-1 / F-2 bootstrap re-runs idempotently and recreates empty tables).
4. Resolve. Failures bubble as a typed `MemoryStoreError("factory_reset_failed", cause)`.

In **release builds** (`__DEV__ === false`), the gallery section MUST be conditionally omitted (not just hidden) so the button cannot be reached by accessibility traversal or `expo-router` deep-linking. The `factoryReset()` function itself remains exported (it is the same function the future Parent app will invoke); it is only the UI affordance that is dev-only.

This is the architecture.md §9 AP-22 *Operational caveat* compensating control. The supervised-in-person-demo posture (`vision.md A-03` strengthened) remains the production stance.

---

## 6. Resolved Decisions

The orchestrator pre-resolved the four feature-level open questions cited in `feature-map.md` L210-216. They are recorded here as **Resolved Decisions** (not Open Questions) because the orchestrator's chained context is authoritative.

### §6.RD-1 — Redactor rule-set migration policy: **migration on read/send, not bulk re-write**

The redactor rule set is **hot-fixable**: a future app version may add categories, tighten patterns, or fix false negatives. Architecture.md §5 *PII redaction guarantee* therefore mandates a pre-send pass — **a record written under v1 rules might be sent under v3 rules**, and the only way to honour the §5 contract is to re-run the current binary's rule set immediately before envelope-send.

This feature implements migration-on-read/send (F-9): the send-site pass uses the current `REDACTOR_VERSION`, drops failing rows from the envelope, and **does NOT delete or rewrite them in the DB**. The `redactor_version` column on each row is for diagnostics only — it tells a future investigator "this row's persisted content was produced by rule set v1" — but the sent payload's PII guarantee is a function of the current binary, not the column value.

A bulk re-write is explicitly rejected: it would (a) re-touch every row on every redactor bump (write-amplification on a flash-storage-backed device), (b) make the diagnostic value of `redactor_version` worthless, and (c) provide no additional safety beyond what F-9 already guarantees.

### §6.RD-2 — Storage location: **per-device-local only, app-private**

Per `vision.md Q-05` resolution: per-device-local at PoC, no cloud sync, no cross-device. The database file lives in `expo-sqlite`'s default app-private storage location on iOS and Android — `expo-sqlite ~16.x` handles the platform-specific path; this feature does NOT touch `FileSystem.documentDirectory` directly.

WAL mode is enabled per architecture.md §3 *Database* row. Factory-reset (F-15) wipes the file. App uninstall wipes the file (OS-level guarantee).

### §6.RD-3 — `kind=fact` session expiry: **30-minute wall-clock TTL since `last_accessed_at`**

A "session" is operationalised as a wall-clock TTL of **30 minutes since `last_accessed_at`** on each `kind=fact` row (F-11). Lifecycle hooks (`AppState` change to `background`, etc.) are **NOT** used as the trigger because they are unreliable on iOS — backgrounding does not equal closing, and `AppState` events fire inconsistently across iOS major versions.

The wall-clock TTL is:

- **Deterministic** — the same input (a row's `last_accessed_at` and `now`) always produces the same outcome.
- **Testable** — a Jest unit test can pass a fixed `now` to `sweepExpiredFacts(now)` and assert the exact set of rows deleted.
- **Resilient to long backgrounding** — a long-idle app, when re-foregrounded, runs the sweep and does not leak stale facts into the next turn (the pre-envelope-build sweep in F-10 step 1 is the second line of defence).

Two trigger points: app start (database singleton invokes once) AND pre-envelope-build (F-10 step 1).

### §6.RD-4 — Export-friendly schema constraints (OQ-04 inheritance)

Per architecture.md §10 OQ-04 and feature-map.md L216, the §6.1 schema MUST stay export-friendly so a future Parent-app project can lift it without a migration. This feature codifies the rules:

- **UUID v7 ids** (`id` columns on `companions` and `memory_snippets`). UUID v7 is sortable (the high bits are a millisecond timestamp), exportable as a plain string, and matches the `z.uuid()` shared-types schema (which accepts any RFC-9562 UUID variant).
- **No opaque blobs.** Every column is TEXT, INTEGER, or NULL; no BLOB columns. JSON-encoded string fields (`accent_overrides`, `interests`) are stored as TEXT and parseable by any consumer.
- **No opaque vector embeddings in v1.** A future feature may add a vector index for retrieval; that is out of scope here and would land as a separate, optional, side-table that the export pipeline can ignore.
- **`schema_version: int` on every row** (F-3, F-4, F-5). Lets a future migration tool branch on row-by-row schema age without parsing the entire DB.
- **JSON-serialisable column types only** — no platform-specific types, no enums-as-bitfields, no packed-binary columns.

These rules are the feature-level realisation of architecture OQ-04. The Plan phase MUST verify export-friendliness as a feature-level review criterion (feature-map.md L216 explicit ask).

---

## 7. Non-Functional Requirements

### Reliability

**NF-1 — Single-writer SQLite access**

`expo-sqlite` is a synchronous wrapper over native SQLite. The `MemoryStore` API is async at the surface (futures may hide native I/O), but all writes serialise through the single database handle. WAL mode (F-1) gives readers a consistent snapshot during writes. No connection pool, no second handle.

**NF-2 — Idempotent bootstrap**

The schema bootstrap (F-2) MUST be idempotent: running it twice is a no-op. Tested in Jest by invoking the bootstrap function directly twice in a single test and asserting the second invocation does not throw.

### Performance

**NF-3 — Envelope build under 50 ms on a mid-tier device**

`buildMemoryEnvelope({ companionId })` MUST complete in ≤ 50 ms on a mid-tier iOS (iPhone 11 class) and Android (Pixel 4a class) device with a populated DB (5 companions × 64 snippets each = 320 rows total). Verified on-device by the implementer; CI gates only the unit-level correctness, not the wall-clock latency. Rationale: the envelope build is on the §1 latency hot path (architecture.md §5 *Streaming voice-loop pipeline* — feature 008 calls it before every `POST /v1/turn`).

**NF-4 — Sweep under 20 ms with a populated DB**

`sweepExpiredFacts(now)` MUST complete in ≤ 20 ms with the same populated DB profile as NF-3. Same verification posture: implementer-tested on-device, not CI-gated.

### Privacy & Compliance

**NF-5 — No raw pre-redaction text ever persisted**

The `content` column in `memory_snippets` MUST contain **only** post-redactor text. Negative test: a Jest unit test attempts `writeSnippet({ content: "I'm 7 and I was born in 2018", ... })`, asserts `WriteResult.ok === false` and `categories` includes `age_with_year_of_birth`, and asserts no row was inserted. **This realises architecture §9 AP-10 (PII leakage via durable memory) and the strengthened `vision.md A-03` voice-data-minimisation policy** in the persistent layer.

**NF-6 — No third-party analytics SDK in this feature's dep graph**

This feature MUST NOT add any package that would fail the existing AP-12 dep-allowlist (`apps/mobile/scripts/check-dep-allowlist.mjs`). The `dep-allowlist` task on the mobile build pipeline is the enforcement gate; if this feature's PR causes it to fail, the PR is blocked.

**NF-7 — No transcript / audio / frame data touches the memory layer**

The memory layer accepts pre-summarised, pre-redacted **text strings** from upstream callers. It does NOT accept raw audio buffers, transcript blobs, or camera frames. This is the architectural boundary contract from §6.3 *In-flight buffers (no store)* — those buffers live in the voice/camera features and are zeroed on session end; the memory layer is downstream of them and only ever sees text.

### Compatibility

**NF-8 — `expo-sqlite ~16.0.10` (SDK 54-aligned)**

This feature targets the `expo-sqlite ~16.0.10` already installed by feature 002 (`apps/mobile/package.json`). The architecture.md §3 informative pin reads `expo-sqlite ^15`; per the §3 *Expo SDK alignment note*, `npx expo install` is authoritative and SDK 54 ships v16. **No new `expo-*` deps are added by this feature** — `expo-sqlite` is already present. If a missing companion library is required (e.g., `expo-crypto` for UUID v7), it MUST be installed via `npx expo install <pkg>` and added to `apps/mobile/package.json` as a dependency.

**NF-9 — Strict TypeScript**

The feature compiles cleanly under `tsc --noEmit` with the existing `apps/mobile/tsconfig.json` (strict mode on). No `any`, no `@ts-ignore`, no `@ts-expect-error` without a comment justifying the suppression.

### Observability

**NF-10 — In-process logging only**

The memory layer MAY log to the existing `apps/mobile` `expo-log` ring buffer (architecture.md §3 *Logging*) for development diagnostics — sweep counts, envelope sizes, redaction rejections. It MUST NOT exfiltrate any of these counters to a third-party service. The "Share diagnostics" developer-only screen (architecture.md §7 *Logging*) is the only egress path and is not built by this feature.

---

## 8. Constraints

### From architecture.md

- **§3 *Database*** — `expo-sqlite` (SQLite via WAL); enforced by F-1.
- **§3 *Validation*** — `zod` schemas shared between mobile and gateway via `imaginary-friend-shared-types`; enforced by F-6 input/output validation.
- **§5 *Request envelope (POST /v1/turn)*** — size cap `≤ 64 entries OR ≤ 32 KB serialised`, HTTP 413 contract `{refusal_reason: "memory_envelope_too_large"}`, PII redaction guarantee at the network boundary; enforced by F-9 / F-10 / F-13.
- **§6.1 *Mobile — Durable Kid-Safe Memory*** — canonical schema for `Companion`, `ChildProfile`, `MemorySnippet`; enforced by F-3 / F-4 / F-5.
- **§7 *Voice-data minimisation & retention*** — no verbatim transcript persistence anywhere in shipping builds; the only durable conversational artefact is PII-redacted `MemorySnippet` summary text per §6.1. Enforced by NF-5 / NF-7.
- **§9 AP-01 *Parasocial-attachment compensating controls*** — kind-scoped retention is one of the listed mitigations (limited session caps, "I'm a computer program" reminders are owned by feature 004). Enforced by F-11 / F-12.
- **§9 AP-10 *PII leakage via durable memory*** — PII redaction at write site AND send site; enforced by F-7 / F-8 / F-9.
- **§9 AP-11 *Recording / transcript retention*** — default-short retention; mobile durable memory is a single SQLite file and a single delete-button operation. Enforced by F-15.
- **§9 AP-22 *Right-to-be-forgotten*** — every byte tagged with its session id (here, with its `companion_id` / `child_profile_id`); single delete-button operation. Enforced by F-15.

### Stack constraints (already locked by feature 002)

- TypeScript `~5.9.2` strict mode (matches `apps/mobile/tsconfig.json`).
- Expo SDK 54 / RN 0.81 / React 19.1 — no new SDK alignment work.
- Jest (`^29.7.0`) + `jest-expo ~54.0.7` + `@testing-library/react-native ^12.9.0` — already wired in `apps/mobile/jest.config.js` (verified from `apps/mobile/package.json` per orchestrator's "verify from feature 002 artifacts" instruction).
- `zod ^4.4.3` (matches the `imaginary-friend-shared-types` zod major). The `z.uuid()` API is unchanged from v3; `z.instanceof(Uint8Array)` is the cross-runtime safe pattern (NFR-06 in feature 001's spec).
- pnpm workspaces; `imaginary-friend-mobile` declares `imaginary-friend-shared-types: workspace:*` already (verified in `apps/mobile/package.json`).
- AP-12 dep-allowlist gate is live (`apps/mobile/scripts/check-dep-allowlist.mjs`); any new dep MUST clear it.

### Touch zone

- **`apps/mobile/**` only.** This feature does not add files anywhere else in the monorepo. Specifically out of bounds:
  - `packages/shared-types/**` — feature 001 owns it; this feature consumes via `import { ... } from "imaginary-friend-shared-types"` only.
  - `apps/gateway/**` — features 003/004/007 own it; nothing in this feature imports gateway code.
  - Root config (`turbo.json`, `pnpm-workspace.yaml`, `.github/workflows/**`) — already configured by feature 002; no changes required by this feature.

### Export-friendliness rules (§6.RD-4)

The rules enumerated in §6.RD-4 are constraints on every column added by this feature. Future features that extend the schema MUST honour them. Phase 4 review of this feature MUST verify export-friendliness as a feature-level review criterion (per feature-map.md L216).

---

## 9. Open Questions

**None.** The orchestrator pre-resolved all four feature-level open questions cited in `feature-map.md` L210-216. They are recorded as **Resolved Decisions** in §6.

If genuinely new questions surface during Research / Plan, they belong in `intent.md § Reviewer Findings` or `research.md § Open Questions`, not retroactively here.

---

## 10. Acceptance Criteria

### Storage

- [ ] **AC-01** — Opening the app for the first time creates `imaginary-friend.db` in `expo-sqlite`'s app-private storage with WAL mode enabled (verified by reading `PRAGMA journal_mode` after open).
- [ ] **AC-02** — All four tables (`companions`, `child_profiles`, `memory_snippets`, `meta`) exist after first open. (Verified by `SELECT name FROM sqlite_master WHERE type='table'`.)
- [ ] **AC-03** — Bootstrap is idempotent: running it twice in the same Jest test does not throw and leaves the table set unchanged.
- [ ] **AC-04** — Foreign keys are enforced (`PRAGMA foreign_keys = ON`): deleting a `companions` row cascades to its `memory_snippets`.

### API surface

- [ ] **AC-05** — `memoryStore.upsertCompanion(...)` round-trips: a freshly written companion is returned from `getCompanion(id)` with all shared-types fields equal (UUID v7 generated server-side if `id` not supplied; `created_at` populated as ISO-8601 UTC).
- [ ] **AC-06** — `memoryStore.getChildProfile()` always returns a parseable shared-types `ChildProfile` (defaults to `{ interests: [] }` on a fresh DB).
- [ ] **AC-07** — `memoryStore.patchChildProfile({ first_name: "Ada" })` updates only the supplied field; subsequent `getChildProfile()` reflects the patch and preserves other fields.
- [ ] **AC-08** — `memoryStore.writeSnippet(...)` returns `{ ok: true, snippet }` for clean text and inserts a row; the returned `snippet` parses against the shared-types `MemorySnippet` schema.
- [ ] **AC-09** — `memoryStore.listSnippets(companionId)` returns shared-types `MemorySnippet[]` only (no `companion_id` / `child_profile_id` / `last_accessed_at` / `redactor_version` / `activity_tag` / `schema_version` leaks).

### PII redactor

- [ ] **AC-10** — `redact("123 Maple Street")` returns `{ ok: false, categories: ["street_address"] }`.
- [ ] **AC-11** — `redact("Mr. Henderson")` returns `{ ok: false, categories: ["honorific_lastname"] }`.
- [ ] **AC-12** — `redact("family@example.com")` returns `{ ok: false, categories: ["email"] }`.
- [ ] **AC-13** — `redact("Call me at (415) 555-1212")` returns `{ ok: false, categories: ["phone"] }`.
- [ ] **AC-14** — `redact("I'm 7 and I was born in 2018")` returns `{ ok: false, categories: ["age_with_year_of_birth"] }`.
- [ ] **AC-15** — `redact("My favourite colour is blue")` returns `{ ok: true, text: "My favourite colour is blue" }`.
- [ ] **AC-16** — `writeSnippet({ content: "I live at 123 Maple Street", ... })` returns `{ ok: false, categories: ["street_address"] }` AND no row is inserted (verified by post-call row count).
- [ ] **AC-17** — Every persisted `memory_snippets` row has a `redactor_version` equal to `REDACTOR_VERSION` at the time of write.

### Send-site redaction (the §5 contractual pass)

- [ ] **AC-18** — `buildMemoryEnvelope({ companionId })` re-runs the current redactor over each candidate snippet's content. A row that was written under an older rule set (simulated by manually inserting a row whose `content` would now fail redaction) is **dropped from the envelope** but **not deleted from the DB**.
- [ ] **AC-19** — The returned `MemoryRecord.memory_snippets` array contains zero snippets whose content fails the current `redact(...)` rule set. (Property-tested.)

### Kind-scoped retention

- [ ] **AC-20** — `sweepExpiredFacts(now)` deletes every `kind=fact` row whose `last_accessed_at` is more than 30 minutes before `now`, and deletes nothing else (no `preference`, no `story-state`).
- [ ] **AC-21** — Opening the database (singleton initialisation) invokes `sweepExpiredFacts()` exactly once.
- [ ] **AC-22** — `buildMemoryEnvelope(...)` invokes `sweepExpiredFacts()` as its first step.
- [ ] **AC-23** — `clearStoryState(activityId)` deletes every `kind=story-state` row whose `activity_tag = activityId` and returns the count; deletes nothing else.
- [ ] **AC-24** — `writeSnippet({ kind: "story-state" })` without `activityId` throws a typed validation error.
- [ ] **AC-25** — A `kind=preference` row is **never** deleted by `sweepExpiredFacts` or by `trimForOverflow`.

### Envelope size cap (§5)

- [ ] **AC-26** — A `buildMemoryEnvelope(...)` result with 65+ candidate snippets is trimmed to ≤ 64 entries, retaining the highest-priority snippets first per F-10's stable ordering.
- [ ] **AC-27** — A result whose serialised JSON would exceed 32 KB is trimmed to ≤ 32 KB by progressively dropping lowest-priority snippets.
- [ ] **AC-28** — `validateMemoryEnvelopeSize(result.memory_snippets) === true` for every envelope returned by `buildMemoryEnvelope(...)`.

### 413 / `prune_memory` trim policy (§5.D)

- [ ] **AC-29** — `trimForOverflow({ companionId })` deletes oldest `kind=fact` snippets first (lowest `last_accessed_at`, ties broken by `id ASC`).
- [ ] **AC-30** — After all `kind=fact` rows are exhausted, it proceeds to `kind=story-state` in the same ordering.
- [ ] **AC-31** — It NEVER deletes a `kind=preference` row.
- [ ] **AC-32** — Calling `trimForOverflow(...)` followed by `buildMemoryEnvelope(...)` returns an envelope where `validateMemoryEnvelopeSize(...) === true`.
- [ ] **AC-33** — If the only remaining snippets are `kind=preference` and the envelope still exceeds the cap, the function logs a `MemoryStoreError("preferences_over_cap")` event and returns the trimmed envelope as-is (does not delete preferences).

### Factory reset

- [ ] **AC-34** — `memoryStore.factoryReset()` deletes the database file and reinitialises an empty schema; subsequent `listCompanions()` returns `[]`, `listSnippets(...)` returns `[]`, and `getChildProfile()` returns the empty default.
- [ ] **AC-35** — The "Factory reset memory" button is rendered in the `/gallery` screen when `__DEV__ === true`.
- [ ] **AC-36** — The "Factory reset memory" button is **not rendered** (not just hidden) when `__DEV__ === false` (verified via a Jest test that mocks `__DEV__ = false` before requiring the gallery screen module, OR via a snapshot diff).

### CI / Tooling

- [ ] **AC-37** — `pnpm -F imaginary-friend-mobile typecheck` exits 0 with no type errors.
- [ ] **AC-38** — `pnpm -F imaginary-friend-mobile lint` exits 0 with no warnings (under `--max-warnings 0`).
- [ ] **AC-39** — `pnpm -F imaginary-friend-mobile test` exits 0 with all new tests passing alongside the existing 5 smoke tests from feature 002.
- [ ] **AC-40** — `turbo run dep-allowlist --filter=imaginary-friend-mobile` exits 0 (no new analytics-SDK transitive deps introduced).
- [ ] **AC-41** — `turbo run build --filter=imaginary-friend-mobile` exits 0 (the `dep-allowlist` → `build` `dependsOn` wiring from feature 002 still passes).

### Export-friendliness (§6.RD-4 — Phase 4 review criterion)

- [ ] **AC-42** — Every column in `companions`, `child_profiles`, `memory_snippets` is TEXT, INTEGER, or NULL — no BLOB.
- [ ] **AC-43** — Every row in every table has a `schema_version` column populated with a positive integer.
- [ ] **AC-44** — All `id` columns contain UUID v7 strings (verified by parsing the high bits as a millisecond timestamp consistent with `created_at`).
- [ ] **AC-45** — No vector-embedding or other opaque-blob column has been added.

---

## 11. Risks

### R-1 — Redactor false negatives leak PII into the envelope

**Severity:** Medium  
**Description:** A regex-based redactor will miss obfuscated PII ("My address is one two three Maple Street", "my e_mail is x at y dot com", non-Latin scripts). The PII guarantee is a *best-effort* one at PoC scope; architecture.md §6.1 explicitly chose regex over a classifier.  
**Mitigation:** The rule set is **versioned** (F-7) and **hot-fixable on read/send** (§6.RD-1) without a backfill. Adversarial test cases land in Jest as the rule set evolves. The supervised-in-person-demo posture (`vision.md A-03` strengthened) bounds the harm. A future Parent-app project will likely upgrade to a classifier — anticipated by the `RedactionResult` shape (categories array, not a boolean).

### R-2 — Envelope build latency on a fragmented WAL DB

**Severity:** Low  
**Description:** SQLite WAL files can grow over a long-running session if checkpoints don't fire; large WAL → slower reads → slower envelope build → §1 latency budget pressure (NF-3).  
**Mitigation:** `expo-sqlite` performs default WAL checkpoints; the database is small (320 rows worst case, NF-3); verified on-device by the implementer. If needed, a manual `PRAGMA wal_checkpoint(TRUNCATE)` can be issued at app start before the first sweep.

### R-3 — Send-site redaction silently drops too many snippets, child loses context

**Severity:** Low–Medium  
**Description:** If a redactor rule-set bump retroactively classifies many existing rows as PII, the next envelope ships with most snippets dropped and the model loses context ("the companion forgot everything I told it last week"). This is a UX regression at the moment of a redactor patch.  
**Mitigation:** F-9 returns a `dropped_count` for diagnostics so a developer can detect the regression quickly. The §6.RD-1 design accepts this tradeoff: privacy guarantee > UX continuity at a redactor bump. A future Parent-app project may add a "review what was hidden" surface; not in this feature.

### R-4 — `clear_story_state` orphan rows if feature 010 forgets to call it

**Severity:** Low  
**Description:** `kind=story-state` rows live until `clearStoryState(activityId)` is called by a future activity-mode feature (010). If feature 010 forgets to call it on activity end, story-state rows accumulate.  
**Mitigation:** Story-state rows ARE eligible for `trimForOverflow` (F-13 step 1) and ARE deleted by `factoryReset` (F-15) — there is no permanent leak. The §6.RD-3-style wall-clock TTL was not extended to story-state because activity duration is unknown a priori (a 5-minute story vs. a 30-minute math drill); an arbitrary TTL would either over-prune or under-prune. The contract is documented; feature 010's spec should mandate the call.

### R-5 — UUID v7 generation library availability

**Severity:** Low  
**Description:** Node 20+ ships `crypto.randomUUID()` which generates v4, not v7. React Native does NOT have a built-in UUID generator. `expo-crypto` provides `randomUUID()` (v4) but not v7.  
**Mitigation:** Add `uuid ^11.x` as a regular dep (it's tiny, has no analytics deps, and supports v7 via `import { v7 as uuidv7 } from "uuid"`). Verified clean against the existing AP-12 allowlist in the Plan phase. If `uuid` proves problematic, a 30-line v7 implementation per RFC 9562 is acceptable as a fallback (Plan-phase decision).

### R-6 — `expo-sqlite` v16 API drift from architecture's v15 informative pin

**Severity:** Low  
**Description:** Architecture.md §3 informatively pins `expo-sqlite ^15`; SDK 54 ships `expo-sqlite ~16.0.10` (verified in `apps/mobile/package.json`). The v16 API is async-first (`openDatabaseAsync`, `execAsync`, etc.); v15 had both sync and async. F-1's database singleton MUST use the v16 async API.  
**Mitigation:** Plan-phase task to confirm the exact v16 API surface against `expo-sqlite ~16.0.10` (Research phase output). All examples in this spec are written against the v16 API conventions (closeAsync, deleteDatabaseAsync). The `Expo SDK alignment note` in architecture.md §3 explicitly authorises this drift.

---

## 12. Implementation File Plan (informative; finalised in Plan phase)

> This is a sketch to orient the Research and Plan phases. The Plan phase produces the authoritative file map.

| Path                                              | Purpose                                                                                                            |
|---------------------------------------------------|--------------------------------------------------------------------------------------------------------------------|
| `apps/mobile/src/memory/database.ts`              | `expo-sqlite` singleton open + WAL/foreign-keys pragmas + bootstrap (F-1, F-2).                                    |
| `apps/mobile/src/memory/schema.sql.ts`            | The four `CREATE TABLE IF NOT EXISTS` statements as TypeScript template strings (F-3, F-4, F-5).                   |
| `apps/mobile/src/memory/redactor.ts`              | `REDACTOR_VERSION`, `RedactionCategory`, `RedactionResult`, `redact(...)` (F-7).                                   |
| `apps/mobile/src/memory/uuid.ts`                  | UUID v7 generator (wraps `uuid.v7` per R-5).                                                                       |
| `apps/mobile/src/memory/companions.ts`            | `upsertCompanion` / `getCompanion` / `listCompanions` (F-6, F-3).                                                  |
| `apps/mobile/src/memory/childProfile.ts`          | `getChildProfile` / `patchChildProfile` (F-6, F-4).                                                                |
| `apps/mobile/src/memory/snippets.ts`              | `writeSnippet` / `listSnippets` / `deleteSnippet` / `clearStoryState` / `sweepExpiredFacts` (F-6, F-8, F-11, F-12).|
| `apps/mobile/src/memory/envelope.ts`              | `buildMemoryEnvelope` / `trimForOverflow` (F-9, F-10, F-13).                                                       |
| `apps/mobile/src/memory/factoryReset.ts`          | `factoryReset` (F-15).                                                                                             |
| `apps/mobile/src/memory/index.ts`                 | Public barrel export.                                                                                              |
| `apps/mobile/src/memory/__tests__/redactor.test.ts`        | AC-10..AC-15 + R-1 adversarial cases.                                                                       |
| `apps/mobile/src/memory/__tests__/storage.test.ts`         | AC-01..AC-09 schema + CRUD round-trips (uses `expo-sqlite`'s in-memory DB if available, else a temp file).  |
| `apps/mobile/src/memory/__tests__/retention.test.ts`       | AC-20..AC-25 sweep + clear_story_state.                                                                     |
| `apps/mobile/src/memory/__tests__/envelope.test.ts`        | AC-18, AC-19, AC-26..AC-33 envelope build + trim ordering.                                                  |
| `apps/mobile/src/memory/__tests__/factoryReset.test.ts`    | AC-34..AC-36.                                                                                               |
| `apps/mobile/app/(root)/gallery.tsx` (modify)              | Add the dev-only "Developer · Memory" section + factory-reset button (F-14).                                |

The **only** file modified outside `apps/mobile/src/memory/**` is `apps/mobile/app/(root)/gallery.tsx` (F-14). No changes to root config, no new pnpm dep beyond `uuid` (R-5), no changes to feature 002's existing components.

---

## 13. Cross-Feature Contract Summary

| Direction       | Counterpart                  | Contract                                                                                                           |
|-----------------|------------------------------|--------------------------------------------------------------------------------------------------------------------|
| **Imports from** | `imaginary-friend-shared-types` (feature 001) | `Companion`, `ChildProfile`, `MemorySnippet`, `MemoryRecord` zod schemas; `validateMemoryEnvelopeSize(...)` helper; `RefusalReason` enum (for typed error mapping). |
| **Exports to**   | `imaginary-friend-mobile / companion-pick (feature 006)` | `memoryStore.upsertCompanion(...)`, `memoryStore.getChildProfile()`, `memoryStore.patchChildProfile(...)`. Picker writes the chosen archetype + name + accent_overrides. |
| **Exports to**   | `imaginary-friend-mobile / voice-loop client (feature 008)` | `memoryStore.buildMemoryEnvelope({ companionId })` (called per turn); `memoryStore.trimForOverflow({ companionId })` (called on HTTP 413 from the gateway AND on `event: cue` `name: "prune_memory"` from the SSE stream). |
| **Exports to**   | `imaginary-friend-mobile / activity modes (feature 010)` | `memoryStore.writeSnippet({ kind: "story-state", activityId, ... })`; `memoryStore.clearStoryState(activityId)` (called on activity end). |
| **Exports to**   | `imaginary-friend-mobile / adaptive content (feature 011)` | `memoryStore.writeSnippet({ kind: "preference" \| "fact", ... })`, `memoryStore.listSnippets(...)` (read-only context). Per feature-map.md §F-L-04 the adaptive-content feature relies on the `MemorySnippet` runtime contract owned by this feature. |
| **Does NOT touch** | `apps/gateway/**`            | Gateway is stateless w.r.t. child memory; memory ships in the request envelope. (Architecture.md §5 boundary table.) |
| **Does NOT touch** | `packages/shared-types/**`   | Shared schemas are owned by feature 001; this feature consumes them as a workspace dep. Any schema gap surfaces as a finding against feature 001, not a unilateral edit here. |

---

*End of spec.md.*
