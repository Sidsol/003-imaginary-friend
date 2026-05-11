# Implementation Log — Feature 005 · Durable Kid-Safe Memory

**Orchestrator:** crispy-implement
**Mode:** autopilot, chain, sequential (user override of fleet_eligible=true; rationale: feature 004 concurrent on apps/gateway, keep diffs tidy)
**Monorepo:** D:\Repos\imaginary-friend (main @ 83504e9 before S1)
**Touch zone:** apps/mobile/** + root pnpm-lock.yaml
**Forbidden:** apps/gateway/**, packages/**, apps/parent/**

## Pre-flight (orchestrator)

- ✅ Manifest `ready: true`, `blocker_count: 0`
- ✅ review_gates.intent.status = passed; review_gates.plan.status = passed
- ✅ git status clean on `main`
- ✅ apps/mobile/jest.config.js transformIgnorePatterns already include `expo(?:nent)?` glob → expo-crypto will match; T-001 likely no patch needed (will verify post-install)
- Per-slice sub-agents (per SUBAGENTS.md §9 row "Slice implementation"): test-author (RED) → implementer (GREEN) → spec-review + code-review (parallel sync). Orchestrator gates on `severity: high` per §6.

---

## Slice progress


### S1 — DB Foundation, Schema, UUID v7, Factory-Reset

- **Start:** 2026-05-10 (immediately after pre-flight)
- **Pre-flight T-001:** `npx expo install expo-crypto` → expo-crypto ~15.0.9 added; pnpm-lock.yaml updated; jest `--listTests` smoke green (no SyntaxError); dep-allowlist green. No `jest.config.js` patch needed (existing `expo(?:nent)?` regex covers expo-crypto).
- **test-author:** wrote uuid.test.ts (5), db.test.ts (11), factory-reset.test.ts (4). RED verified: all 3 suites fail with `Cannot find module`. Smoke baseline intact.
- **implementer:** wrote db/{uuid,schema,migrations,index}.ts + factory-reset/index.ts + index.ts barrel + node-types.d.ts (ambient) + __mocks__/expo-sqlite.js (test-infra; node:sqlite-backed). All 4 gates green (typecheck / lint --max-warnings 0 / 22 jest tests / dep-allowlist).
- **spec-review:** status:ok. AC-01..04, AC-34, AC-42..45 covered. 2 low findings (advisory).
- **code-review:** status:ok. 2 medium + 3 low. Mediums:
    - M-S1-CR-1: `node-types.d.ts` global ambient scope leaks `node:fs`/`node:path`/`__dirname` into production typecheck; recommend moving under `__tests__/` or test-scoped tsconfig.
    - M-S1-CR-2: `closeDb()` doesn't `await pendingOpen`; narrow race window if close-during-open is triggered (e.g., factoryReset while bootstrap in flight). Recommend `await pendingOpen` in try/catch before nulling handle.
- **Gates (S1 boundary):** G-1 ✅ G-2 ✅ G-3 ✅ G-4 ✅
- **Commit:** `4d12e49` — feat(mobile): 005-durable-kid-safe-memory S1 — DB foundation, schema, UUID v7, factory-reset
- **Forbidden-zone diff:** empty (apps/gateway, packages, apps/parent untouched).
- **Open findings (not halting; carry forward):** M-S1-CR-1, M-S1-CR-2 — tracked for S2-S5 if relevant; `closeDb` race may resurface in S5 sweep wiring.

### S2 — Repos + Redactor Stub

- **test-author:** 4 RED suites — repo.companion (CRUD + UUID v7 server-side + strip-on-read), repo.child-profile (empty-DB default, partial patch, sentinel hidden), repo.memory-snippet (CRUD + clearStoryState + F-12 zod refinement + redactor_version=1 stamping + redactor stub passthrough), repo.strip-on-read (combined keyset assertion). 4 RED, 4 PASS (S1+smoke).
- **implementer:** 4 production files + barrel extension. WriteSnippetInputSchema uses zod superRefine at public boundary for F-12. ChildProfile getter on empty DB returns `ChildProfile.parse({})` (value-equal to `.partial().parse({})` per shared-types `interests: [].default`). FK error wrapped (jest-realm workaround). All gates green; 45 tests passing.
- **spec-review:** status:ok, 2 low (F-LOW-2 literal-vs-value-equal documentation nit; FK error wrapper transparency).
- **code-review:** status:ok, 2 medium + 4 low. Mediums:
    - M-S2-CR-1: `dbInsertSnippet` catch re-throws plain `Error` instead of `MemoryStoreError` — discriminator-bearing surface preferred. **Carry-forward note for S4**: if S4 envelope/errors module narrows the taxonomy, consider revisiting this wrapper.
    - M-S2-CR-2: `upsertCompanion` post-insert guard throws plain `Error`. Same recommendation.
  Lows: ZodError vs WriteResult dual failure channel; `as Record<…>` casts on JSON.parse (would be `as unknown` for AD-2 purity); `'self'` sentinel literal duplicated (DRY); hand-rolled `kind` enum should derive from shared-types schema.
- **Gates (S2 boundary):** G-1 ✅ G-2 ✅ G-3 ✅ (45 tests) G-4 ✅
- **Commit:** `84e23bc` — feat(mobile): 005-durable-kid-safe-memory S2 — repos + redactor stub
- **Forbidden-zone diff (4d12e49..HEAD):** empty.
- **Carry-forward findings to track:** M-S1-CR-1, M-S1-CR-2, M-S2-CR-1, M-S2-CR-2.

### S3 — Redactor (versioned, dual-pass, Hermes-safe)

- **test-author:** `redactor.test.ts` — 6+6 cases per category × 5 categories (NF-10 ≥5/≥5 floor cleared with margin), AC-15 clean passthrough, multi-category dedup, Hermes-safe meta-test (no `(?<`), `Object.isFrozen(RULES)`, `REDACTOR_VERSION === 1` from both barrel and rules, idempotency, 200-string < 500 ms corpus, AC-16 write-site zero-row, AC-17 redactor_version stamping. RED verified.
- **Test-artifact cleanup (orchestrator-applied, logged deviation):** S2 test-author left `describe('S2 redactor stub — passthrough only (S3 will swap the body)', …)` with concrete passthrough assertions on `"123 Maple Street"` that — per the describe-block's own self-stated lifetime — must be removed when S3 swaps the redactor body. Removed the two `it()` blocks; kept the durable `REDACTOR_VERSION === 1` assertion; added a clean-text round-trip case in its place so write-site continuity stays covered under the real redactor. Also dropped the now-unused `redact` import in the same file to keep lint green.
- **implementer:** `patterns.ts` (5 Hermes-safe regexes: street_address, honorific_lastname, email, phone, age_with_year_of_birth), `rules.ts` (REDACTOR_VERSION + RedactionCategory literal-union + frozen RULES), `index.ts` (real `redact()` iterating RULES, Set-based category dedup, hard-reject AD-3). Returned `status: partial` flagging the S2 stub-block conflict (resolved out-of-band by orchestrator as above). After cleanup: 8 suites / 129 tests passing.
- **spec-review:** status:ok, 2 low (regression-pin opportunity on plan §S3 adversarial negatives; honorific list extension docs nit).
- **code-review:** status:ok, 5 low/info (honorific case-sensitivity decision worth documenting; phone pattern leading-anchor symmetry; `Object.freeze` shallow; email regex polynomial O(n²) backtracking flagged but well below ReDoS budget; positive observations recorded).
- **Gates (S3 boundary):** G-1 ✅ G-2 ✅ G-3 ✅ (129 tests) G-4 ✅
- **Commit:** `9664570` — feat(mobile): 005-durable-kid-safe-memory S3 — redactor
- **Forbidden-zone diff (84e23bc..HEAD):** empty.

### S4 — Envelope Builder + Trim Policy + 413 Mapping

- **test-author:** `envelope.build.test.ts` and `envelope.trim.test.ts`. Covers AC-18..19 drop-not-delete, AC-22 sweep-as-step-1, AC-26..28 caps, AC-29..32 trim ordering + round-trip, AC-33 literal `preferences_over_cap` log-only, F-LOW-1 LAA bump on survivors only, F-LOW-2 ChildProfile fallback, `companion_not_found` literal, Intent G5 anti-arithmetic structural grep. RED: 2 new suites fail at module resolution; S1+S2+S3 (8 suites / 129 tests) still pass.
- **implementer:** envelope/{errors,trim,build,index}.ts + sweep.ts + factory-reset import refactor + barrel extension + node-types.d.ts shim widening (fs.existsSync / fs.readdirSync — extends pre-existing S1 file). `MemoryStoreError` hoisted from S1 inline → envelope/errors.ts (canonical); reference-stable through barrel. All size checks via `validateMemoryEnvelopeSize` (G5). Sweep deletes only `kind='fact'` with `last_accessed_at < cutoff`; SELECT-COUNT-then-DELETE guard preserves the AC-19 zero-DELETE invariant during clean builds. 10 suites / 159 tests green.
- **spec-review:** status:ok, **zero findings**. Evidence catalog provided: F-MED-2/F-LOW-1/F-LOW-2 explicitly resolved; AD-3/AD-5/AD-6/G5 verified at file:line granularity.
- **code-review:** status:ok, 2 medium + 7 low.
    - **M-S4-CR-1 (carry-forward of M-S1-CR-1):** `node-types.d.ts` widened (fs.existsSync/readdirSync added). Latent guardrail erosion — production code can now silently import node:fs without compile error. Recommended: move under `__tests__/` with test-only tsconfig before S5 or as tech-debt ticket.
    - **M-S4-CR-2 (carry-forward of M-S2-CR-1/CR-2):** three pre-S4 `throw new Error` call sites (`dbInsertSnippet`, `upsertCompanion`, migrations unknown-version) remain unmigrated. Out-of-scope for S4; opens follow-up to extend `MemoryStoreErrorCode` union.
  Lows: DRY between build/trim (`rowToCandidate`/`bumpLastAccessedAt` duplicated); trim `while` loop deletes one-at-a-time outside a transaction (AD-1 makes this safe but multi-statement non-atomic); console.error logger (good for AC-33; future-shim opportunity); `TRIM_KIND_PRIORITY` naming overloaded; `Object.freeze` consistency; perf info (O(n×m) send-site redact); dead defensive branch.
- **Gates (S4 boundary):** G-1 ✅ G-2 ✅ G-3 ✅ (159 tests) G-4 ✅
- **Commit:** `36d8d87` — feat(mobile): 005-durable-kid-safe-memory S4 — envelope builder + trim policy + 413 mapping
- **Forbidden-zone diff (9664570..HEAD):** empty.
- **Open carry-forwards into S5:** M-S1-CR-1/M-S4-CR-1 (node-types.d.ts scope), M-S1-CR-2 (closeDb race — narrow), M-S2-CR-1/CR-2/M-S4-CR-2 (plain Error vs MemoryStoreError unification).
