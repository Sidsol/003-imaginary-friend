# Outline: durable-kid-safe-memory — 5 vertical slices

**Feature ID:** 005-durable-kid-safe-memory
**Project:** 003-imaginary-friend
**Phase:** 5 — Structure (consumes `spec.md`, `research.md`, `intent.md`, `CONTEXT.md`)
**Agent:** crispy-structure (autopilot)
**Touch zone:** `apps/mobile/**` only — single repo (`D:\Repos\imaginary-friend\`)
**Status:** Draft — ready for Plan
**Date:** 2026-05-10

> Slice count and order match `intent.md §"Slice Strategy"` (5 slices) and `feature-map.md L210–216` (`estimated_slices: 5`). Each slice is end-to-end testable under `jest` + `jest-expo`. Boundaries respect the single-mutator rule (AD-10): every slice ships through the same `getDb()` singleton and the same `MemoryStore` barrel.

---

## Slice Map (visual)

```mermaid
flowchart LR
    S1["S1 — DB Foundation<br/>(schema, UUID v7, factory-reset, expo-crypto)"]
    S2["S2 — Repos<br/>(typed CRUD, strip-on-read)"]
    S3["S3 — Redactor<br/>(versioned, dual-pass, Hermes-safe)"]
    S4["S4 — Envelope Builder<br/>(trim, 413, validateMemoryEnvelopeSize)"]
    S5["S5 — prune_memory Cue + TTL Sweep + Glue<br/>(/gallery dev-button)"]

    S1 --> S2
    S1 --> S3
    S2 --> S4
    S3 --> S4
    S4 --> S5
```

ASCII fallback:

```
            ┌──────────────────────────┐
            │   S1  DB Foundation      │
            │   (sqlite + UUIDv7 +     │
            │    factory-reset +       │
            │    expo-crypto install)  │
            └──────┬─────────────┬─────┘
                   │             │
        ┌──────────▼───┐   ┌─────▼──────────┐
        │  S2  Repos   │   │ S3  Redactor   │
        │  (CRUD +     │   │ (pure, dual-   │
        │   parse-on-  │   │  pass, Hermes- │
        │   return)    │   │  safe)         │
        └──────────┬───┘   └─────┬──────────┘
                   │             │
                   └──────┬──────┘
                          │
            ┌─────────────▼──────────────┐
            │  S4  Envelope Builder      │
            │  (validateMemoryEnvelope-  │
            │   Size, send-site redact,  │
            │   last_accessed_at bump)   │
            └─────────────┬──────────────┘
                          │
            ┌─────────────▼──────────────┐
            │  S5  prune_memory cue +    │
            │  fact TTL sweep + dev-     │
            │  mode /gallery button +    │
            │  full AC-1..AC-45 gate     │
            └────────────────────────────┘
```

---

## Slice S1 — DB Foundation, Schema, UUID v7, Factory-Reset

**Goal.** Stand up the `getDb()` singleton, the four `CREATE TABLE IF NOT EXISTS` blocks, the meta-table migration scaffold, the hand-rolled RFC 9562 UUID v7 generator (seeded by `expo-crypto`), and a working `factoryReset()` close → delete → reopen path. After S1 the DB exists, opens with WAL + foreign_keys + synchronous=NORMAL PRAGMAs, and can be torn down and rebuilt deterministically inside jest. **No business logic, no redactor, no envelope.**

**Architectural decisions realised.** AD-1 (singleton + WAL PRAGMAs), AD-2 (schema DDL only — no read-side parsing yet), AD-7 (programmatic `factoryReset()` only; the UI button lives in S5), AD-8 (UUID v7 + `expo-crypto` install), AD-10 (async-only API surface).

**Deliverables (boundary).**
- `apps/mobile/src/memory/db/**` — singleton accessor, PRAGMA bootstrap, schema DDL, meta-table migration scaffold (literal comment `// future migrations land here` preserved per F-2 step 4 — forwarded low), UUID v7 helper.
- `apps/mobile/src/memory/factory-reset/**` — `closeAsync → deleteDatabaseAsync → re-bootstrap` sequence (callable from code; UI affordance deferred to S5).
- `apps/mobile/src/memory/index.ts` (skeleton) — exports `getDb`, `factoryReset`, `uuidv7` only at this slice.
- `apps/mobile/package.json` — single dep add via `npx expo install expo-crypto` (binding AD-8 + Reviewer Findings high/medium row from Intent gate).
- `apps/mobile/jest.config.*` — touched ONLY if the post-install jest smoke surfaces a SyntaxError from an `expo-crypto` transitive (forwarded medium from Intent gate; default expectation is "no edit needed").

**Test scope (jest, mobile).**
- DB open returns a connection; `PRAGMA journal_mode` reads back as `wal`; `PRAGMA foreign_keys` reads back as `1`.
- All four tables (`companions`, `child_profiles`, `memory_snippets`, `meta`) exist after first open (matches AC-02).
- Bootstrap idempotency: calling the bootstrap twice in one test does not throw and leaves the table set unchanged (AC-03 / NF-2).
- Foreign-key cascade: inserting a `companions` row + `memory_snippets` rows, deleting the parent, asserting children are gone (AC-04).
- UUID v7 conformance: version nibble = `7`, variant bits = `10`, the high-bit 48-bit timestamp is monotonically non-decreasing over a tight `for` loop and matches `Date.now()` to within a few ms (AC-44 partial — full schema-wide UUID-v7 audit reruns in S5).
- `factoryReset()` round-trip: write a sentinel row, call `factoryReset()`, reopen, assert empty (AC-34 — the API-level case; the UI-rendering case lands in S5).
- Post-install jest smoke run (one-liner `pnpm -F imaginary-friend-mobile test` from the slice's CI gate) to verify `expo-crypto` does NOT trip `transformIgnorePatterns`.

**Acceptance checkpoint.**
- [ ] AC-01, AC-02, AC-03, AC-04, AC-34 (API-level only), AC-44 (UUID v7 conformance — full schema-wide audit deferred to S5).
- [ ] AC-42, AC-43, AC-45 partial — TEXT/INTEGER/NULL only, `schema_version` on every table row, no BLOB columns introduced (DDL-level check; full audit reruns in S5).
- [ ] `expo-crypto` listed in `apps/mobile/package.json` `dependencies`; `pnpm install` clean; `turbo run dep-allowlist --filter=imaginary-friend-mobile` exits 0 (AP-12 gate, AC-40).
- [ ] `pnpm -F imaginary-friend-mobile typecheck | lint | test` all exit 0 after the install (AC-37/38/39 partial — full-suite reruns in S5).
- [ ] `getDb()`, `factoryReset()`, `uuidv7()` are the ONLY exports in `src/memory/index.ts` at this point (no leak of internal helpers).
- [ ] Migration scaffold contains the literal comment `// future migrations land here` (forwarded low — spec F-2 step 4).

**Depends on.** None within this feature (feature 002 mobile foundation is already merged: `expo-sqlite ~16.0.10`, jest-expo, ESLint, dep-allowlist, `/gallery` screen, FrostedCard primitives per CONTEXT.md §2).

**Unblocks.** S2 (repos need `getDb()` + UUID v7), S3 (redactor is pure but its `REDACTOR_VERSION` constant lives in the same `src/memory/` tree S1 establishes — see S3 note below), S4 transitively, S5 transitively.

**Risk notes.**
- **R-1 / Intent G10 — expo-sqlite v16 connection cache.** `openDatabaseAsync('imaginary-friend.db')` returns the cached connection per name unless `useNewConnection: true`. Factory-reset MUST `closeAsync()` before `deleteDatabaseAsync()`; tests run multiple round-trips so this is exercised on every CI run. (AD-1 rationale; `research.md *Notable Gaps* §G10`.)
- **R-2 / Intent G9 — `expo-crypto` install + `transformIgnorePatterns`.** Forwarded medium from Intent gate. Plan owns the literal `npx expo install expo-crypto` task and the post-install jest re-run; if jest fails with `SyntaxError: Unexpected token export`, append `expo-crypto` to the `transformIgnorePatterns` allow-block — otherwise leave config untouched.
- **R-3 — UUID v7 hand-roll bugs.** Mitigated by per-bit unit tests against RFC 9562: version nibble, variant bits, timestamp monotonicity in a 1000-iteration loop. If the hand-roll proves fiddly, `uuid ^11.x` is the documented fallback per `spec R-5` + AD-8.

---

## Slice S2 — Repos (Companion / ChildProfile / MemorySnippet typed CRUD)

**Goal.** Implement typed CRUD for the three entity tables behind the public `MemoryStore` API surface. Every getter parses returned rows against the shared-types zod schema **before** they leave `src/memory/`; the at-rest diagnostic columns (`companion_id`, `child_profile_id`, `last_accessed_at`, `redactor_version`, `activity_tag`, `schema_version`) are stripped on read. The redactor is **stubbed** in this slice (a pass-through `{ ok: true, text }`) so `writeSnippet` can be wired end-to-end; S3 replaces the stub with the real implementation.

**Architectural decisions realised.** AD-2 (read/write side; strip-on-read parse-on-return contract), AD-4 (only the `clearStoryState(activityId)` boundary API + the F-12 zod refinement at the write site; the TTL sweep lands in S4/S5), AD-9 (no React context — direct typed function imports), AD-10 (single mutator per table — one writer function per repo).

**Deliverables (boundary).**
- `apps/mobile/src/memory/repo/**` — three thin repos (companions, child-profile, memory-snippets). Each file exports its `upsert`/`get`/`list`/`patch`/`write`/`delete` functions and a private `rowToShared(row)` helper that does the `.parse()` call.
- `apps/mobile/src/memory/index.ts` — extends the public surface to `upsertCompanion`, `getCompanion`, `listCompanions`, `getChildProfile`, `patchChildProfile`, `writeSnippet`, `listSnippets`, `deleteSnippet`, `clearStoryState` (the latter is a thin DELETE-by-`activity_tag`; the activity-modes wiring lives in feature 010).
- `apps/mobile/src/memory/redactor/` — **stub only** (`export const redact = (s) => ({ ok: true, text: s }); export const REDACTOR_VERSION = 1`). S3 replaces the body without changing the signature.

**Test scope (jest, mobile).**
- **Round-trip CRUD per entity:** write → read returns a value that `Companion.parse()` / `ChildProfile.parse()` / `MemorySnippet.parse()` accepts (AC-05, AC-06, AC-08).
- **Strip-on-read coverage:** `listSnippets()` and `getCompanion()` return zero keys from the at-rest diagnostic set (`companion_id`, `child_profile_id`, `last_accessed_at`, `redactor_version`, `activity_tag`, `schema_version`). Asserted via `Object.keys(...)` set-difference (AC-09).
- **ChildProfile fallback:** `getChildProfile()` on a fresh DB returns `ChildProfile.partial()` defaulting `{ interests: [] }` (AC-06; forwarded low from Intent gate — spec F-10 step 3).
- **`patchChildProfile` partiality:** patching `first_name` leaves other fields untouched (AC-07).
- **`'self'` sentinel:** all snippet rows carry `child_profile_id = 'self'` at rest; `child_profile_id` is never present on the parsed return value (AD-2 + vision A-12).
- **F-12 zod refinement:** `writeSnippet({ kind: 'story-state' })` **without** `activityId` throws a typed validation error (AC-24; forwarded low from Intent gate — implemented as a zod refinement at the public `MemoryStore` write boundary, not deep inside repo internals).
- **FK enforcement:** writing a `MemorySnippet` with an unknown `companionId` errors (FK violation surfaces as a typed `ValidationError` or storage error per Error Model).
- **UUID v7 generation on insert:** if caller omits `id`, the inserted row gets a UUID v7 from S1's helper (AC-05).
- **`clearStoryState(activityId)` boundary:** deletes only `kind=story-state` rows matching `activity_tag = activityId`; preferences and facts untouched (AC-23). The activity-modes consumer (feature 010) is out of scope; only the boundary API is tested here.

**Acceptance checkpoint.**
- [ ] AC-05, AC-06, AC-07, AC-08, AC-09, AC-23, AC-24.
- [ ] **Every repo getter calls `<SharedType>.parse(row)` before returning** (forwarded low from Intent gate — code-review row "AD-2 strip-on-read"). Verified by inspection AND by the strip-on-read test asserting no at-rest column keys leak.
- [ ] `MemoryStore` write boundary contains the zod refinement that rejects `story-state` without `activityId` (forwarded low — F-12).
- [ ] `getChildProfile()` returns `ChildProfile.partial()` with `{ interests: [] }` on empty DB (forwarded low — F-10 step 3).
- [ ] No new dep added in this slice; AP-12 gate (AC-40) re-runs and exits 0.
- [ ] `pnpm -F imaginary-friend-mobile typecheck | lint | test` exit 0; existing 5 smoke tests from feature 002 still green (partial AC-37/38/39).

**Depends on.** S1 (`getDb()`, UUID v7 helper, schema DDL).

**Unblocks.** S4 (envelope needs all three repos to load candidate snippets + companion + child profile). Also unblocks downstream feature 006 (companion picker — the first `upsertCompanion` caller) and feature 008 (voice-loop client — the first `listSnippets` caller) at the *interface* level (those consumers can typecheck against `src/memory/index.ts` once S2 lands).

**Risk notes.**
- **Stubbed redactor coupling.** `writeSnippet` will compile and pass tests in S2 with the stub, then "tighten" in S3 when the real redactor lands. The test file for `writeSnippet` MUST be re-run as part of S3's acceptance to catch any regression where the wired-in real redactor changes the rejection semantics. (Documented in §"Context-Management Notes" below.)
- **Schema parse drift.** If `imaginary-friend-shared-types` ships a schema change between S2 and a later slice, the parse-on-return calls will start failing. Mitigation: the test-author writes one assertion per repo that the parsed return matches the schema's `safeParse(...).success === true`, so drift surfaces as a clean test failure rather than a runtime mystery.

---

## Slice S3 — Redactor (versioned, dual-pass, Hermes-safe)

**Goal.** Replace S2's stub with the real pure `redact(input: string): RedactionResult` module: a frozen rule registry covering the five `architecture.md §6.1` PII categories (`street_address`, `honorific_lastname`, `email`, `phone`, `age_with_year_of_birth`), a `REDACTOR_VERSION` integer constant, regex shapes restricted to non-capturing groups + forward lookahead only (Hermes-safe), and the write-site wiring that hard-rejects matched content. Send-site wiring lands in S4 (same `redact()` call, different policy: drop-from-envelope-but-don't-delete-from-DB).

**Architectural decisions realised.** AD-3 (versioned dual-pass redactor; only the write-site pass + the pure module in this slice — send-site reuse lands in S4).

**Deliverables (boundary).**
- `apps/mobile/src/memory/redactor/**` — real implementation: `redact.ts`, `rules.ts`, `version.ts`, internal frozen rule registry, exported `REDACTOR_VERSION` constant.
- `apps/mobile/src/memory/repo/` — single edit: `writeSnippet` now calls the real `redact()` and returns `{ ok: false, reason: 'redacted', categories }` on a match (no row inserted); stamps surviving rows with `redactor_version = REDACTOR_VERSION` (AC-17).

**Test scope (jest, mobile).**
- **Per-category positive + negative cases (≥ 5 + ≥ 5 per category):** AC-10 (`street_address`), AC-11 (`honorific_lastname`), AC-12 (`email`), AC-13 (`phone`), AC-14 (`age_with_year_of_birth`), plus AC-15 (clean text passes). NF-10 reviewer-binding floor: **5 positive + 5 negative cases per category** authored by the test-author (`Reviewer Findings` row binds this as a slice-level acceptance check; the spec lists representative examples but does not enumerate all 50).
- **Hermes-safe regex shape:** a meta-test reads each compiled rule's `.source` and asserts the string contains **no** `(?<` (no lookbehind, no named groups). This is a structural guard — Hermes parses the regex at module load, so a missed restriction would fail in mobile CI; the meta-test surfaces it on web jest first.
- **Idempotent re-pass:** running `redact(redact(s).text ?? s)` is identical to `redact(s)` for clean text (no double-redaction artefacts).
- **Large-corpus / property test:** a fixed corpus of 200 synthetic strings (clean + dirty mix) is fed through `redact()`; assertions on aggregate behaviour catch catastrophic backtracking regressions.
- **`REDACTOR_VERSION` stamping:** every persisted row from a `writeSnippet({ content: cleanText })` carries `redactor_version === REDACTOR_VERSION` (AC-17).
- **Write-site rejection has zero side-effects:** `writeSnippet({ content: "I live at 123 Maple Street" })` returns `{ ok: false, categories: ['street_address'] }` AND the post-call row count for `memory_snippets` is unchanged (AC-16).
- **Re-run S2's CRUD suite** to verify the stub-to-real swap did not regress any round-trip (regression guard, not a new spec ID).

**Acceptance checkpoint.**
- [ ] AC-10, AC-11, AC-12, AC-13, AC-14, AC-15, AC-16, AC-17.
- [ ] ≥ 5 positive + ≥ 5 negative cases per NF-10 PII category — forwarded slice acceptance per the Intent reviewer floor.
- [ ] Hermes-safe meta-test asserts zero lookbehind / named groups across the rule registry (Intent G4 → AD-3 realisation).
- [ ] S2's repo tests continue to pass with the real redactor wired in (no regression from the stub-to-real swap).
- [ ] `pnpm -F imaginary-friend-mobile typecheck | lint | test` exit 0.

**Depends on.** S1 (the redactor module lives in the `src/memory/` tree S1 establishes, and `REDACTOR_VERSION` is referenced by S1's schema DDL as a NOT NULL column). The redactor itself is a **pure** module — it does not read or write the DB — so its unit tests do not need S1 in the run, but the write-site wiring inside `writeSnippet` does.

> **Note on S2 ↔ S3 parallelism.** Per `intent.md §"Slice Strategy"`, S2 and S3 can run in parallel after S1 if team availability allows: S3's pure-module tests do not touch any repo, and S2 ships with a redactor stub. If parallelism is taken, the integration point is the `writeSnippet` site, and the integrator MUST run S2's repo suite + S3's redactor suite together as the merge gate. **Default recommendation: serialise S2 → S3** to keep the test-author / implementer / spec-review / code-review chain context-bounded.

**Unblocks.** S4 (envelope builder calls `redact()` at the send site — same pure module, different drop-not-reject policy).

**Risk notes.**
- **R-1 (spec) — Redactor false negatives.** Mitigation owned at the per-category test-case floor (5+5) and the property test. The slice's spec-review reviewer MUST audit the rule patterns against the spec §5.C examples and flag any pattern that is obviously too narrow.
- **Intent G4 — Hermes regex caveat.** AD-3 restricts rule shape up front; the meta-test makes the restriction enforceable in CI. If a future rule needs lookbehind semantics, it must be rewritten as a forward-lookahead + capture group at design time.
- **Re-pass idempotency.** A bad rule could "tag" already-clean text on re-run. The idempotency test guards this; if it fails, the rule is broken, not the wiring.

---

## Slice S4 — Memory-Envelope Builder + Trim Policy + 413 Mapping

**Goal.** Land `buildMemoryEnvelope({ companionId })` and `trimForOverflow({ companionId })` as the two functions that together produce every `memory_envelope` payload shipped to the gateway. The builder is the sole producer; the trim function is the deletion-side counterpart shared by both the gateway-413 retry path AND the proactive `prune_memory` SSE cue handler. Both delegate the 32 KB / 64-entry size check to the shared-types `validateMemoryEnvelopeSize` helper — no local size math, ever. After S4 the feature is **send-ready** end-to-end: a caller can `writeSnippet(...)` → `buildMemoryEnvelope(...)` → ship.

**Architectural decisions realised.** AD-3 (send-site pass; drop-from-envelope-but-don't-delete-from-DB), AD-4 (TTL sweep wired as builder step 1), AD-5 (deterministic build ordering `(kind_priority ASC, last_accessed_at DESC, id ASC)`, `validateMemoryEnvelopeSize` delegation, `last_accessed_at` bump on survivors), AD-6 (single shared `trimForOverflow` function, `MemoryStoreError("preferences_over_cap")` semantics).

**Deliverables (boundary).**
- `apps/mobile/src/memory/envelope/**` — `buildMemoryEnvelope`, `trimForOverflow`, the `kind_priority` lookup, the greedy append loop, the `last_accessed_at = now` bump for envelope survivors.
- `apps/mobile/src/memory/index.ts` — extends the public surface with `buildMemoryEnvelope` and `trimForOverflow`. (The `prune_memory` *cue handler* — the SSE-shaped wrapper — lands in S5.)
- `apps/mobile/src/memory/errors.ts` (or equivalent location) — `MemoryStoreError` discriminated-union type with the literal `"preferences_over_cap"` and `"companion_not_found"` codes per intent.md Error Model.

**Test scope (jest, mobile).**
- **Build ordering:** with a synthetic snippet set (mixed kinds, mixed `last_accessed_at`), the envelope contents match the AD-5 ordering `(kind_priority ASC, last_accessed_at DESC, id ASC)` and the trim contents match the AD-6 reverse `(kind_priority DESC, last_accessed_at ASC, id ASC)`. UUID v7 + `id ASC` tie-break is deterministic by construction (AD-8).
- **Size-cap integration:** `validateMemoryEnvelopeSize(result.memory_snippets) === true` for every envelope returned by `buildMemoryEnvelope(...)` — including the 65-snippet case (AC-26) and the 32 KB serialised case (AC-27). AC-28 is the universal post-condition.
- **Shared-helper delegation:** a test pins that `validateMemoryEnvelopeSize` is imported and called inside the builder (mock + spy; or a structural test that the local file has zero size arithmetic). Intent G5 → AD-5 realisation.
- **Send-site redactor pass (AD-3 second pass):** manually insert a row whose `content` would now fail the current `redact()` rule set (simulates a v1-written row under a v3 rule set per spec §6.RD-1). Assert it is **dropped from the envelope** but **NOT deleted from the DB** (AC-18, AC-19). Post-call row count for that ID is unchanged.
- **TTL sweep is builder step 1:** spy on `sweepExpiredFacts` (or instrument the call order); assert it is called before the candidate-snippets query (AC-22). AC-21 (sweep at db init) is verified in S5 once the app-start wiring lands.
- **`last_accessed_at` bump on survivors:** snippets that enter the envelope have `last_accessed_at` bumped to the build's `now`; snippets that did not enter are untouched. Forwarded low from Intent gate — spec F-13 step 4 binding (re-stated for AD-5 step 6).
- **`ChildProfile.partial()` empty fallback:** `buildMemoryEnvelope` against a fresh DB (no `child_profiles` row) returns a valid `MemoryRecord` whose embedded child profile is the empty default — not a parse error. Forwarded low from Intent gate — spec F-10 step 3.
- **Trim: never-drop-preference invariant:** AC-31. Property-tested by generating a synthetic set with arbitrary preference counts; assert no preference row is deleted after `trimForOverflow`.
- **Trim: fact-first, then story-state ordering:** AC-29, AC-30.
- **Trim: `MemoryStoreError("preferences_over_cap")` path:** insert > 64 preferences (or > 32 KB of preference content); call `trimForOverflow`; assert (a) zero preferences deleted, (b) the error is logged in-process with the literal code `"preferences_over_cap"`, (c) the trimmed envelope is returned rather than thrown (AC-33). Naming MUST match `spec F-13 step 3` / `AC-33` verbatim — no `TrimImpossibleError`, no other variant (Intent gate medium severity row, patched in AD-6 step 3).
- **`trimForOverflow` → `buildMemoryEnvelope` round-trip:** AC-32 asserts the post-trim envelope passes `validateMemoryEnvelopeSize`.

**Acceptance checkpoint.**
- [ ] AC-18, AC-19, AC-22, AC-26, AC-27, AC-28, AC-29, AC-30, AC-31, AC-32, AC-33.
- [ ] `validateMemoryEnvelopeSize` is the single source of truth for the cap (no local size arithmetic) — Intent G5 / AD-5 contract.
- [ ] `MemoryStoreError("preferences_over_cap")` literal code present at every call site that matches the spec/AC text (no class-named variants).
- [ ] `last_accessed_at` bump on envelope survivors (forwarded low — F-13 step 4 / AD-5 step 6).
- [ ] Empty `ChildProfile.partial()` fallback when the row is absent (forwarded low — F-10 step 3).
- [ ] Send-site redactor drops-but-does-not-delete (AD-3 contract — AC-18).
- [ ] `pnpm -F imaginary-friend-mobile typecheck | lint | test` exit 0.

**Depends on.** S2 (all three repos), S3 (real `redact()` for the send-site pass).

**Unblocks.** S5.

**Risk notes.**
- **R-2 (spec) — Envelope build latency on a fragmented WAL DB.** A perf test is NOT in spec (no NF-3 SLA test required), but the builder should remain dominated by `JSON.stringify(snippets).length` cost which is sub-millisecond at ≤ 64 entries. Documented to satisfy the reviewer; no perf-suite obligation.
- **Drop-not-delete coupling.** A bug where the send-site pass *deletes* a row instead of dropping it would silently corrupt the rule-set-rollback story. The test for AC-18 is the binding guard; spec-review MUST re-verify this on the slice's review pass.
- **Race between sweep and build.** AD-10 single-mutator rule means both `sweepExpiredFacts` and `buildMemoryEnvelope` run on the same handle in sequence inside one `withExclusiveTransactionAsync` if needed. The Plan phase decides whether the sweep + build are one transaction or two; the test for AC-22 only requires the sweep ran first.

---

## Slice S5 — `prune_memory` Cue Handler + `kind=fact` TTL Sweep Glue + Dev-Mode `/gallery` Button + Full-Feature Gate

**Goal.** Wire the remaining glue: the `prune_memory` SSE cue handler module (a thin wrapper around S4's `trimForOverflow` with no-retry semantics), the app-start invocation of `sweepExpiredFacts()` (one-shot, per AC-21), the dev-mode-only "Factory reset memory" button in `/gallery` (gated by `__DEV__`), and the full-feature acceptance gate against the complete AC-1..AC-45 set. After S5 the feature ships.

**Architectural decisions realised.** AD-4 (app-start sweep + final glue), AD-6 (the SSE cue *handler module* lands here; the SSE *dispatcher* lives in feature 008 — this slice only exposes the handler with the right semantics so 008 can wire it), AD-7 (the UI affordance — the button itself, gated by `__DEV__`; the underlying `factoryReset()` is already callable from S1).

**Deliverables (boundary).**
- `apps/mobile/src/memory/cues/**` — `prune_memory` cue handler module that wraps `trimForOverflow` and exports a function feature 008's SSE dispatcher will call directly.
- `apps/mobile/src/memory/db/**` — single edit: append the one-shot `sweepExpiredFacts()` invocation to the db-singleton init path (right after the WAL/foreign_keys PRAGMAs). This is the SECOND trigger for the sweep; the pre-build trigger already landed in S4.
- `apps/mobile/app/(root)/gallery.tsx` — append a dev-only "Developer · Memory" section + "Factory reset memory" button, **conditionally omitted (not just hidden) when `__DEV__ === false`** per AD-7. Uses `Alert.alert` for the destructive confirm dialog. **No other edits to `/gallery`.**
- `apps/mobile/src/memory/index.ts` — extends the public surface with the `prune_memory` cue handler export.
- `apps/mobile/src/memory/__tests__/**` — full-feature acceptance suite that re-runs every AC-1..AC-45 case from all prior slices plus the new S5 cases (AC-20, AC-21, AC-25, AC-35, AC-36).

**Test scope (jest, mobile).**
- **TTL sweep correctness:** `sweepExpiredFacts(now)` deletes every `kind=fact` row whose `last_accessed_at` is more than 30 minutes before `now`, and deletes nothing else — no `preference`, no `story-state` (AC-20). The 30-minute boundary is tested with a fixed `now` argument (jest-deterministic; no real clock dependency).
- **App-start trigger:** opening the DB singleton invokes `sweepExpiredFacts()` exactly once (AC-21). Spied via the cue handler's call counter.
- **Never-delete-preference invariant (the global one):** AC-25 asserts NO codepath (sweep OR trim) ever deletes a `kind=preference` row. Property-tested across multiple scenarios.
- **`prune_memory` cue handler uses the shared `trimForOverflow`:** the cue handler module's deletion ordering MUST match `trimForOverflow` byte-for-byte (it literally calls it). A regression test asserts the handler is a thin wrapper, not a re-implementation.
- **`/gallery` dev-mode rendering:** mocks `global.__DEV__ = true` before requiring the screen module; renders; finds the "Factory reset memory" button (AC-35).
- **`/gallery` production-mode omission:** mocks `global.__DEV__ = false` before requiring the screen module; renders; asserts the "Factory reset memory" button is **not present in the tree** (not hidden, not visually-hidden — fully omitted per AD-7) (AC-36).
- **`factoryReset()` end-to-end via UI codepath:** simulate the button tap (or call the same handler the button calls), assert empty round-trip per AC-34 (re-asserting S1's API-level case in the UI codepath).
- **Full-feature gate — re-run AC-1..AC-45 against the assembled feature:**
  - Storage (AC-1..AC-4)
  - API surface (AC-5..AC-9)
  - PII redactor (AC-10..AC-17)
  - Send-site redaction (AC-18, AC-19)
  - Kind-scoped retention (AC-20..AC-25)
  - Envelope size cap (AC-26..AC-28)
  - Trim policy (AC-29..AC-33)
  - Factory reset (AC-34..AC-36)
  - CI / Tooling (AC-37..AC-41)
  - Export-friendliness (AC-42..AC-45) — including the full UUID-v7-everywhere audit per AC-44.

**Acceptance checkpoint.**
- [ ] AC-20, AC-21, AC-25, AC-35, AC-36 (new in this slice).
- [ ] **Full AC-1..AC-45 suite green** — this is the binding feature-level acceptance gate per `feature-map.md L216` (Phase 4 review of this feature).
- [ ] `pnpm -F imaginary-friend-mobile typecheck | lint | test` exit 0 (AC-37, AC-38, AC-39 — full-run).
- [ ] `turbo run dep-allowlist --filter=imaginary-friend-mobile` exits 0 (AC-40 — only `expo-crypto` was added in S1; verified again here).
- [ ] `turbo run build --filter=imaginary-friend-mobile` exits 0 (AC-41 — the `dep-allowlist` → `build` `dependsOn` wiring from feature 002 still passes).
- [ ] Export-friendliness audit: AC-42 (TEXT/INTEGER/NULL only), AC-43 (`schema_version` on every row), AC-44 (UUID v7 high-bit timestamp matches `created_at` for every `id` column across all three tables), AC-45 (no opaque-blob / vector-embedding column added).
- [ ] `/gallery` dev-mode section exists in `__DEV__`, fully omitted otherwise (verified by snapshot OR `__DEV__`-mocked render assertion).

**Depends on.** S4 (`trimForOverflow`, `buildMemoryEnvelope`, `sweepExpiredFacts` all exist). Transitively S1+S2+S3.

**Unblocks.** Nothing within this feature (S5 is the final slice). Externally:
- **Feature 006 (companion picker)** — can wire `upsertCompanion` to its naming/accent surface.
- **Feature 008 (voice-loop client)** — can wire `buildMemoryEnvelope` into POST /v1/turn and the SSE dispatcher into the `prune_memory` cue handler module S5 ships.
- **Feature 010 (activity-mode shells)** — can wire `clearStoryState(activityId)` at activity-end transitions.
- **Future Parent-app project (OQ-04 / §6.RD-4 export path)** — schema is export-friendly by construction; the export tooling itself is out of MVP scope.

**Risk notes.**
- **R-4 (spec) — `clear_story_state` orphan rows if feature 010 forgets to call it.** Mitigated because story-state rows ARE eligible for `trimForOverflow` and factory-reset (no permanent leak). Documented in spec; no action in this feature beyond exposing the API.
- **`/gallery` snapshot vs. `__DEV__`-mock test.** Spec AC-36 allows either approach. The Plan phase should pick one and document it; mixing both creates flaky CI. Default recommendation: `__DEV__`-mock + render-tree assertion (more durable across UI refactors).
- **Full-suite test runtime.** Re-running AC-1..AC-45 in one jest invocation is the feature gate; if runtime balloons past the existing 002 baseline by > 30 s, profile and consider splitting into multiple `describe.each` blocks (not new test runners).

---

## Slice Dependency Graph (machine-readable)

```yaml
slices:
  S1: { depends_on: [], unblocks: [S2, S3] }
  S2: { depends_on: [S1], unblocks: [S4] }
  S3: { depends_on: [S1], unblocks: [S4] }
  S4: { depends_on: [S2, S3], unblocks: [S5] }
  S5: { depends_on: [S4], unblocks: [] }
parallelizable_waves:
  - [S1]
  - [S2, S3]   # after S1; default = serial, parallel only if team availability allows (see S3 note)
  - [S4]
  - [S5]
external_unblocks:
  S2: [feature_006_interface, feature_008_interface]
  S5: [feature_006_runtime, feature_008_runtime, feature_010_runtime, future_parent_app_export_path]
```

**Wave count: 4.** Three serial waves (S1 → {S2,S3} → S4 → S5) with one optional intra-wave fan-out (S2 ‖ S3).

---

## Context-Management Notes

The implementer + test-author + spec-review + code-review chain runs **once per slice**. Each agent should load only its own deliverables plus the **public API** of upstream slices (not their internals). The boundaries below are the minimum reload set for each role.

| Slice | Implementer + test-author reload (own) | Trust from upstream (public API only) | Re-read from prior slices |
|---|---|---|---|
| **S1** | `apps/mobile/src/memory/db/**`, `apps/mobile/src/memory/factory-reset/**`, `apps/mobile/package.json`, `intent.md AD-1/AD-2(DDL)/AD-7/AD-8/AD-10`, `spec.md F-1/F-2/F-3/F-4/F-5/F-14/F-15`, `research.md *Persistence Story*`, `research.md *Notable Gaps* §G1/G2/G9/G10`. | None (no prior slices). | None. |
| **S2** | `apps/mobile/src/memory/repo/**`, `apps/mobile/src/memory/index.ts`, `intent.md AD-2/AD-9/AD-10`, `spec.md F-3/F-4/F-5/F-6/F-12`, `imaginary-friend-shared-types` schemas (`Companion`, `ChildProfile`, `MemorySnippet`). | S1's `getDb()`, `uuidv7()`, `factoryReset()` signatures from `src/memory/index.ts`; **NOT** S1's PRAGMA internals or schema DDL strings (the schema is consumed via `getDb()`, not re-declared). | Re-read `intent.md` Reviewer Findings table (binding lows: parse-on-return, F-10 step 3 fallback, F-12 refinement). |
| **S3** | `apps/mobile/src/memory/redactor/**`, single edit to `apps/mobile/src/memory/repo/<snippets>`, `intent.md AD-3`, `spec.md §5.C F-7/F-8`, `architecture.md §6.1` PII categories, `research.md *Notable Gaps* §G4` (Hermes regex caveat). | S1's UUID v7 (transitively, via S2's writes); S2's `writeSnippet` signature and the redactor *stub* contract. The pure redactor module has no upstream DB dependency. | None beyond Intent for forwarded findings. |
| **S4** | `apps/mobile/src/memory/envelope/**`, `apps/mobile/src/memory/errors.ts`, `apps/mobile/src/memory/index.ts` (additions), `intent.md AD-3 (send-site)/AD-4/AD-5/AD-6`, `spec.md §5.D F-10/F-11/F-13`, `imaginary-friend-shared-types` `validateMemoryEnvelopeSize` + `MemoryRecord`, `research.md *Notable Gaps* §G5`. | S2 *repo signatures* (`listSnippets`, `getCompanion`, `getChildProfile`) from `src/memory/index.ts`; **NOT** S2's `rowToShared` internals. S3's `redact()` + `REDACTOR_VERSION` from the public redactor barrel. | Re-read `intent.md` Reviewer Findings (forwarded lows: F-13 step 4 bump, F-10 step 3 fallback, `MemoryStoreError("preferences_over_cap")` literal). |
| **S5** | `apps/mobile/src/memory/cues/**`, single edit to `apps/mobile/src/memory/db/` (sweep-at-init wiring), single edit to `apps/mobile/app/(root)/gallery.tsx`, full AC suite `apps/mobile/src/memory/__tests__/**`, `intent.md AD-4/AD-6/AD-7`, `spec.md F-11/F-12/F-14/F-15`, `spec.md §10` (full AC list). | S4's `trimForOverflow`, `buildMemoryEnvelope`, `sweepExpiredFacts` signatures from `src/memory/index.ts`; S1's `factoryReset()`. The cue handler is a thin wrapper — it MUST NOT re-implement the deletion ordering. | Full `spec.md §10` AC list (AC-1..AC-45) is the binding feature gate. |

**General rules.**

1. **Public surface lock.** Every slice's outward-facing types/signatures live in `apps/mobile/src/memory/index.ts`. Downstream agents read **only** that file plus the slice's own deliverables — never an upstream slice's internal helper files. This caps the context window of each chain at a stable ceiling.
2. **No back-edits to closed slices.** Once a slice is merged, later slices may add new exports but may NOT modify the *signatures* of prior-slice exports. (Internal implementations may change if a regression requires it; the test suite from the prior slice is the guard.)
3. **Forwarded findings travel with the slice.** Every "Forwarded to Plan" row in `intent.md` Reviewer Findings is restated below as a binding slice-level acceptance check (see next section). The implementer + spec-reviewer of the assigned slice MUST close each finding before the slice's acceptance checkpoint is green.
4. **Re-read budget per slice ≈ 1 spec section + 1–2 intent ADs + 1 research §.** If a slice's prompt would force reloading more than that, it is too large and should be re-split — but for this feature the boundaries above stay inside that budget by construction.

---

## Forwarded Reviewer Findings (binding per slice)

The `intent.md §"Reviewer Findings"` table forwards five items to the Plan phase. Per the Structure phase contract, each forwarded item becomes a **slice-level acceptance check** with a named owning slice. Items already patched in the Intent artifact (the high/medium rows) are NOT restated — they are closed.

| Sev | Source | Finding | Owning slice | Slice-level acceptance check |
|---|---|---|---|---|
| medium | code-review | `expo-crypto` may need a `transformIgnorePatterns` update after install. | **S1** | After `npx expo install expo-crypto`, run `pnpm -F imaginary-friend-mobile test`. If it exits 0, leave `jest.config.*` untouched. If a `SyntaxError: Unexpected token export` surfaces from inside `expo-crypto` or a transitive, append the offending package name to the existing `transformIgnorePatterns` allow-block — and ONLY that name. (AD-8 + Intent gate row.) |
| low | spec-review | AD-6 step 4 / spec F-13 step 4: `last_accessed_at = now` bump on envelope survivors. | **S4** | The builder's last documented step (AD-5 step 6 / F-13 step 4) MUST bump `last_accessed_at = now` for every snippet that entered the envelope. Tested by inserting a known-old fact, building once, asserting the post-build `last_accessed_at` equals the build's `now` argument. |
| low | spec-review | AD-5 step 2 / spec F-10 step 3: missing → empty `ChildProfile.partial()` fallback. | **S4** (primary) + **S2** (`getChildProfile` getter) | `buildMemoryEnvelope` on a fresh DB (no `child_profiles` row) MUST return a valid `MemoryRecord` with an empty `ChildProfile.partial()`-shaped child profile — not a parse error, not a thrown `ValidationError`. Tested in both S2 (`getChildProfile()` direct call) and S4 (the builder's composition). |
| low | spec-review | API zod refinement: F-12 `story-state without activityId` rejection at the public boundary. | **S2** | The public `MemoryStore` write entry point applies a zod refinement: `writeSnippet({ kind: 'story-state', ... })` without `activityId` throws a typed `ValidationError`. Implemented at the boundary (not buried in repo internals). Tested via AC-24. |
| low | spec-review | Data Model Summary / spec F-2 step 4: literal `// future migrations land here` comment in the migration scaffold. | **S1** | The meta-table migration switch in `apps/mobile/src/memory/db/` contains the literal source comment `// future migrations land here` verbatim. Verified by `grep -F "// future migrations land here" apps/mobile/src/memory/db/` exiting 0. |
| low | code-review | AD-2 strip-on-read: no enforcement mechanism specified. | **S2** | Every public getter in `apps/mobile/src/memory/repo/**` MUST call the appropriate shared-types `.parse(row)` before returning. Enforced by (a) inspection in the slice's code-review pass and (b) the strip-on-read test asserting no at-rest diagnostic key (`companion_id`, `child_profile_id`, `last_accessed_at`, `redactor_version`, `activity_tag`, `schema_version`) leaks out of any getter. |

**Already-closed Intent gate items** (restated for traceability; NOT slice-level acceptance because they were patched in the Intent artifact itself):

- **high / code-review — AD-8 `expo-crypto` install:** patched in intent.md AD-8 rewrite; S1 owns the `npx expo install expo-crypto` Plan task.
- **medium / spec-review — AD-8 "zero new deps" contradiction with NF-8:** patched in intent.md AD-8 rewrite.
- **medium / spec-review — `TrimImpossibleError` vs `MemoryStoreError("preferences_over_cap")`:** patched in intent.md AD-6 step 3 + Error Model row; S4 acceptance re-verifies the literal naming.

---

*End of outline.md.*
