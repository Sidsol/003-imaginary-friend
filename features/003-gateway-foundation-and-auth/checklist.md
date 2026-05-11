# Pre-Implementation Checklist: 003 — Gateway Foundation & Auth

**Validated:** 2026-05-11
**Feature folder:** `crispy-docs/projects/003-imaginary-friend/features/003-gateway-foundation-and-auth/`
**Validator:** crispy-yield (autopilot, single-pass)
**Source plan-of-record:** `plan.md` (post reviewer-pass; 73 tasks across 6 slices)
**Status:** ✅ Ready for implementation — `crispy-implement` may proceed.

---

## 1. Artifact Completeness

| Phase     | Artifact                              | Status | Notes                                                                                                       |
|-----------|---------------------------------------|--------|-------------------------------------------------------------------------------------------------------------|
| Clarify   | `spec.md`                             | ✅     | 10 user stories (US-1..US-10); 14 FRs; 9 NFRs; success criteria enumerated; CONTEXT.md + CONTEXT.research-vocabulary.md sidecars present. |
| Research  | `research.md`                         | ✅     | 44 KB; blind-research header present; F-G-01..F-G-13 findings catalogued.                                   |
| Intent    | `intent.md`                           | ✅     | 3 architecture options + recommendation (Option A — plugin-composition); 9 cross-cutting decisions CC-1..CC-9; reviewer-finding table with SR-001..SR-007 + CR-PLAN-CRIT-1 + CR-PLAN-MED-1 resolutions documented inline. |
| Structure | `outline.md`                          | ✅     | 6 vertical slices (S1..S6) with machine-readable graph block; every slice has `automation: HITL` + `automation_reason` + `checkpoint_criteria_count`. |
| Plan      | `plan.md`                             | ✅     | File-level recipe per slice; frozen interface seams (§3); fenced `task_graph` block at foot. |
| Plan      | `tasks.md`                            | ✅     | 73 tasks (S1=16, S2=12, S3=12, S4=8, S5=16, S6=9); per-story coverage table; behaviour-ordered (L3) annotations. |
| Plan      | `contracts/session-api.yaml`          | ✅     | OpenAPI 3.1; four endpoints (`/v1/session/start`, `/v1/session/refresh`, `/health`, `/health/deep`); 401 uses gateway-local `error` field; 429 uses `RefusalReason.rate_limit` (CR-PLAN-CRIT-1 resolution). |
| Yield     | `review-gates.yaml`                   | ✅     | Both gates `passed` (intent autopilot 2026-05-10; plan autopilot 2026-05-11). |

---

## 2. CRISPY Quality Gates

| Gate                                                           | Status | Evidence |
|----------------------------------------------------------------|--------|----------|
| **Blind research** — research.md has no feature-spec bias      | ✅     | research.md header + content scoped to `apps/gateway` scaffold + cross-cutting architecture rows only. |
| **Review gates passed** — intent + plan both `passed`           | ✅     | `review-gates.yaml` — intent: `high:3, medium:3, low:4` (all high resolved in-place); plan: `critical:1, blocker:1, major:7, medium:1, minor:2` (all resolved per SUBAGENTS.md §8 retry-once). |
| **Vertical slices are end-to-end** — each touches all layers   | ✅     | S1 boot→route; S2 plugin→DB→hook; S3 schema→lib→plugin→route→test; S4 plugin+route+runbook; S5 plugin+route+server+tests; S6 plugin+route+boot+acceptance. |
| **Plan has file-level specificity** — every task names file(s) | ✅     | Every row in tasks.md and every task in plan.md `task_graph` has a `files: [...]` field. |
| **Context will be fresh** — outline has reset notes per slice  | ✅     | Each slice in outline.md has a `Context-management note` section (feed-forward / can-drop / carry-forever). |
| **Automation classification present**                          | ✅     | All 6 slices: `automation: HITL` + `automation_reason` (one-sentence justification). |
| **L3 no-horizontal-slicing**                                   | ✅     | tasks.md uses `⫷` (test-first) → `⫸` (impl) pairs per behaviour; not by layer. |

---

## 3. Consistency Checks (Spec → Plan Traceability)

### 3.1 Every P1 spec AC maps to a concrete task

| Spec AC                            | Slice | Task(s)                                                                                |
|------------------------------------|-------|----------------------------------------------------------------------------------------|
| US-1 AS-1 (start happy 200)        | S3    | T-S3-09 (test), T-S3-10 (impl)                                                         |
| US-1 AS-2 (start 401 + audit row)  | S3    | T-S3-09 (test asserts `error:auth_invalid` wire + `kind:session_start_unauthorized` audit) |
| US-1 AS-3 (refresh 200)            | S4    | T-S4-04 (test), T-S4-07 (impl)                                                         |
| US-1 AS-4 (replay 401)             | S4    | T-S4-05 (test), T-S4-06 (impl)                                                         |
| US-2 AS-1 (60/min session 429)     | S5    | T-S5-03 (test), T-S5-09 (impl)                                                         |
| US-2 AS-2 (500/day bearer 429)     | S5    | T-S5-05 (test), T-S5-09 (impl)                                                         |
| US-2 AS-3 (5000/30d bearer 429)    | S5    | T-S5-15 (test — SR-PLAN-F-2 remediation), T-S5-09 (impl)                              |
| US-2 AS-4 (30/min ip 429)          | S5    | T-S5-06 (test), T-S5-09 (impl)                                                         |
| US-2 AS-5 (env-override NFR-9)     | S5    | T-S5-16 (test — SR-PLAN-F-3 remediation), T-S5-02 (config schema)                     |
| US-3 AS-1 (audit row per request)  | S2    | T-S2-01, T-S2-06, T-S2-07                                                              |
| US-3 AS-2 (nightly retention)      | S2    | T-S2-05 (`days=30` per SR-PLAN-F-8), T-S2-10 (test — SR-PLAN-F-4)                     |
| US-3 AS-3 (best-effort audit)      | S2    | T-S2-11 (test — SR-PLAN-F-5), T-S2-07 (impl)                                          |
| US-4 AS-1 (reqId in every log)     | S1    | T-S1-06, T-S1-07, T-S1-13                                                              |
| US-4 AS-2 (latency-line shape)     | S2    | T-S2-12 (test — SR-PLAN-F-6)                                                          |
| US-4 AS-3 (no transcript bytes)    | S1    | T-S1-09 (CI gate — SR-002)                                                            |
| US-5 AS-1 (/health cheap)          | S1    | T-S1-11 (test), T-S1-12 (impl), T-S1-16 (rate-limit-exempt — SR-PLAN-F-9)             |
| US-5 AS-2 (/health/deep 200)       | S6    | T-S6-03 (test), T-S6-04 (impl)                                                        |
| US-5 AS-3 (/health/deep 401)       | S6    | T-S6-03 (test)                                                                         |
| US-6 (nonce filter)                | S3+S4 | T-S3-03/04 (filter lib), T-S4-05 (replay test)                                        |
| US-7 AS-1 (fail-fast missing env)  | S1    | T-S1-04 (zod), T-S1-05 (loader)                                                       |
| US-7 AS-2 (boot log, full form)    | S6    | T-S6-06 (impl), T-S6-07 (test — full 11-field CC-8 form)                              |
| US-7 AS-3 (dev-only dotenv)        | S1    | T-S1-15 (SR-007)                                                                       |
| US-8 (dual-secret window)          | S4    | T-S4-02 (config), T-S4-03 (test), T-S4-06 (impl), T-S4-08 (runbook FR-12)            |
| US-9 (dep-allowlist CI)            | S1    | T-S1-10 (SR-003 — broadened banned list)                                              |
| US-10 (recordLatency primitive)    | S2    | T-S2-03 (test), T-S2-04 (impl), T-S2-08 (decorator wire)                              |

**Result:** ✅ Every P1 acceptance scenario from spec.md has at least one concrete task in tasks.md (file-named, depends-on-graphed).

### 3.2 Intent CC-1..CC-9 — realized in plan

| CC   | Decision                                                  | Realization in plan |
|------|-----------------------------------------------------------|---------------------|
| CC-1 | Plugin registration order (locked)                        | plan.md §S1..S6 each describes the registration step in `server.ts`; final order in `routes/session.ts` registration verified by T-S6-05. |
| CC-2 | `X-Session-Id` wire location for rate-limit key            | T-S5-11 (route wires response header), T-S5-07 (test header echoed), T-S5-09 (`keySession` generator); `/v1/session/start` exception documented inline in plan §S5. |
| CC-3 | Request-id generation (uuid@^11 `v7()`)                    | T-S1-02 (dep add), T-S1-06 (plugin), T-S1-13 (server wire). |
| CC-4 | HMAC dual-secret window                                    | T-S3-02 (`sign/verify(token, secret[, prev])`), T-S4-02 (config PREV), T-S4-03 (rotation test), T-S4-06 (verifier). |
| CC-5 | Audit-log schema location (gateway-local)                  | T-S2-01 (`src/schemas/audit-row.ts` — NOT in shared-types); SR-001 enums (`kind` + `key_class`) included. |
| CC-6 | Two health endpoints                                       | T-S1-12 (cheap; `rateLimit:false`), T-S6-04 (deep; ops-bearer + probe). |
| CC-7 | Refusal-reason source (AMENDED)                            | T-S5-14 (TS-AST scan — `refusal_reason` literals only; `error`-field literals allowed); contracts/session-api.yaml uses gateway-local `error` on 401, `RefusalReason.rate_limit` on 429. |
| CC-8 | Bearer-extractability posture marker                       | T-S6-06 (boot log 11 fields), T-S6-07 (test full form), T-S6-09 (NFR-4 production-mismatch warn — SR-PLAN-F-7). |
| CC-9 | AP-12 dep-allowlist CI (broadened per SR-003)              | T-S1-10 (ships in S1 — gate runs on every later slice). |

**Result:** ✅ All 9 cross-cutting decisions are realized in plan tasks with named files.

### 3.3 Outline slice (S1..S6) → has tasks

| Slice | Task count | First task | Last task |
|-------|------------|------------|-----------|
| S1    | 16         | T-S1-01    | T-S1-16   |
| S2    | 12         | T-S2-01    | T-S2-12   |
| S3    | 12         | T-S3-01    | T-S3-12   |
| S4    | 8          | T-S4-01    | T-S4-08   |
| S5    | 16         | T-S5-01    | T-S5-16   |
| S6    | 9          | T-S6-01    | T-S6-09   |
| **Total** | **73** | | |

**Result:** ✅ Every slice has at least one task; task count matches tasks.md header.

### 3.4 Reviewer-fix tasks present

| Reviewer ID         | Tracked as                                                                | Status |
|---------------------|---------------------------------------------------------------------------|--------|
| SR-001              | T-S2-01 (audit-row `kind` enum + `key_class` enum; §6.2 columns enumerated per SR-PLAN-F-10) | ✅ |
| SR-002              | T-S1-09 (`no-transcript-bytes-in-logs.test.ts` — ships in S1)             | ✅ |
| SR-003              | T-S1-10 (`dep-allowlist.test.ts` — broadened banned list per intent CC-9) | ✅ |
| SR-PLAN-F-1         | T-S5-14 (`refusal-reason-source.test.ts` — `refusal_reason` scope only)   | ✅ |
| SR-PLAN-F-2         | T-S5-15 (`rate-limit-bearer-30d.test.ts`)                                 | ✅ |
| SR-PLAN-F-3         | T-S5-16 (`rate-limit-env-override.test.ts`)                               | ✅ |
| SR-PLAN-F-4         | T-S2-10 (`audit-retention.test.ts`)                                       | ✅ |
| SR-PLAN-F-5         | T-S2-11 (`audit-write-failure-best-effort.test.ts`)                       | ✅ |
| SR-PLAN-F-6         | T-S2-12 (`latency-log-line.test.ts`)                                      | ✅ |
| SR-PLAN-F-7         | T-S6-09 (`boot-log-production-mismatch.test.ts`)                          | ✅ |
| SR-PLAN-F-8         | T-S2-05 (`pruneOlderThan(db, days=30)` — spec authoritative)              | ✅ |
| SR-PLAN-F-9         | T-S1-16 (`health-cheap-no-ratelimit.test.ts`)                             | ✅ |
| SR-PLAN-F-10        | T-S2-01 description expanded to enumerate all §6.2 columns                | ✅ |
| CR-PLAN-CRIT-1      | CC-7 amended; `contracts/session-api.yaml` uses gateway-local `error` field on 401; T-S5-14 scope = `refusal_reason` only | ✅ |
| CR-PLAN-MED-1       | plan.md §S2 + T-S2-05 note (`db.pragma('incremental_vacuum')`, not `db.incremental_vacuum()`) | ✅ |

**Result:** ✅ All 15 reviewer-fix items required by the orchestrator are present in plan/tasks.

### 3.5 Touch zone respected

| Allowed touch              | Used by which task(s)?                                                                 |
|----------------------------|----------------------------------------------------------------------------------------|
| `apps/gateway/**`          | All tasks except T-S1-01 + T-S4-08                                                     |
| Root `package.json` (packageManager only) | T-S1-01 (single field add)                                              |
| `docs/runbooks/secrets.md` | T-S4-08 (new file)                                                                     |

**Forbidden zones honored** (no task touches these):
- `packages/shared-types/**` — gateway re-exports via `schemas/session-envelope.ts` (T-S3-07), never modifies.
- `apps/mobile/**` — not touched anywhere.

**Result:** ✅ Touch zone exactly matches intent §Affected Repositories + spec FR-12. CR-PLAN-CRIT-1 was resolved without extending the touch zone (CC-7 amended in-place rather than promoting `auth_invalid` / `auth_replay` to `RefusalReason`).

---

## 4. Pre-Implementation Readiness

| Check                                                                   | Status | Notes |
|-------------------------------------------------------------------------|--------|-------|
| Implementation base branch identified                                   | ✅     | `main` of `D:\Repos\imaginary-friend` (single-repo monorepo). |
| No repo-wide feature branch created during planning                     | ✅     | Yield does not create branches — `crispy-implement` will create per-slice branches. |
| Network freshness commands skipped (Yield default)                      | ✅     | No `git pull` / `pnpm install` run during Yield (per agent role). |
| Dependencies declared (will be installed by S1)                         | ✅     | S1 installs: `uuid@^11`, `@types/better-sqlite3@^7.6`, `js-yaml@^4`, `@types/js-yaml@^4`; gateway workspace edge to `imaginary-friend-shared-types`. |
| Project builds on current main (pre-flight assumption)                  | ✅     | research.md §1 verified `pnpm typecheck/build/test` clean on the 27-line stub. |
| CONTEXT.md presence                                                     | ✅     | Canonical ubiquitous-language sidecar present; honored throughout intent/outline/plan. |

---

## 5. CI Gates Required at Implementation Time

Three policy gates ship in this feature and must remain green through every slice:

1. **`apps/gateway/tests/dep-allowlist.test.ts`** (S1, T-S1-10) — AP-12 / CC-9 — zero third-party analytics SDKs in dep graph; SR-003 broadened banned list.
2. **`apps/gateway/tests/no-transcript-bytes-in-logs.test.ts`** (S1, T-S1-09) — SR-002 — voice-data minimisation; AST scan of pino call args.
3. **`apps/gateway/tests/refusal-reason-source.test.ts`** (S5, T-S5-14) — CC-7 / SR-PLAN-F-1 — TS-AST scan; `refusal_reason` literals must come from `RefusalReason`, `error`-field literals (`auth_invalid` | `auth_replay`) are deliberately allowed on 401 envelopes.

---

## 6. Fleet Eligibility

**Eligible: yes — for the S4 ↔ S5 pair only.**

- Parallel pair: `[S4, S5]`.
- Hazard files (shared edits in disjoint sections): `apps/gateway/src/plugins/auth.ts` (S4 adds refresh `onRequest`; S5 fills `voidEphemeral` body) + `apps/gateway/src/routes/session.ts` (S4 adds refresh handler; S5 adds X-Session-Id response header).
- Recommendation: **line-range-aware conflict detection.** If the fleet runner is file-level only, serialise S4 → S5 on `auth.ts` and `routes/session.ts`; all other test files in S4/S5 are disjoint and can run in parallel.

---

## 7. Issues Found

**None blocking.** All reviewer findings from both gates resolved per SUBAGENTS.md §8 retry-once rule:

- 0 high-severity unresolved.
- 0 medium-severity unresolved.
- 0 low-severity unresolved that affect implementation correctness.

Open follow-ups (non-blocking, deferred to other features):
- **OQ-INTENT-02** — exact Sentry-analytics-mode predicate in dep-allowlist deferred to S1 implementation choice (acceptable per autopilot policy).
- **OQ-INTENT-03** — `X-Session-Id` mirror in mobile request builder is a cross-feature wire-contract item flagged for feature 007's Clarify gate; not blocking 003.

---

## 8. Summary

The 003-gateway-foundation-and-auth feature has passed both the autopilot intent gate (2026-05-10) and plan gate (2026-05-11), with all 15 reviewer findings (3 high + 12 plan-phase critical/major/minor) resolved in-place without extending the touch zone. The 73 tasks across 6 slices form a coherent dependency graph; every P1 acceptance scenario maps to a concrete file-named task; all 9 cross-cutting decisions are realized; three CI policy gates are wired into S1/S5. Fleet eligibility holds for the S4↔S5 pair under line-range-aware conflict detection. **`crispy-implement` may proceed.**

> ✅ **Planning complete.** Run `@crispy-implement` to begin slice-by-slice TDD implementation, or invoke autopilot/fleet for parallel execution of the S4↔S5 pair (see `outline.md` slice graph). The implementation manifest at `implementation-manifest.yaml` carries everything the implementer needs.
