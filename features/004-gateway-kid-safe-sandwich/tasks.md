# Tasks — 004 Gateway Kid-Safe Sandwich

Priorities: **P1** = required for slice exit; **P2** = required for feature exit; **P3** = nice-to-have.

## S1 — Refusal Copy & Foundations

| ID | Pri | Task |
|----|-----|------|
| T-S1-01 | P1 | Write failing test `tests/refusal-copy.test.ts` — exhaustiveness over `RefusalReason.options` |
| T-S1-02 | P1 | Write failing test `tests/refusal-copy.test.ts` — `refusalCopyFor` suffix encoding |
| T-S1-03 | P1 | Create `src/lib/refusal-copy.ts` with `REFUSAL_COPY` + `refusalCopyFor` |
| T-S1-04 | P1 | Write failing test `tests/moderation-verdict-schema.test.ts` |
| T-S1-05 | P1 | Create `src/schemas/moderation-verdict.ts` |
| T-S1-06 | P1 | Edit `src/schemas/audit-row.ts` — additive widening of `RefusalSource` enum |
| T-S1-07 | P1 | Run gateway tests — all green |
| T-S1-08 | P1 | Commit S1 |

## S2 — System-Prompt Assembler

| T-S2-01 | P1 | Write failing test `tests/system-prompt.test.ts` — scope clause in all 5 archetypes |
| T-S2-02 | P1 | Write failing test — `assemblePrompt` snapshot for `pip` archetype |
| T-S2-03 | P1 | Write failing test — `assemblePrompt` contains activity-mode block |
| T-S2-04 | P1 | Write failing test — `assemblePrompt` renders memory snippets |
| T-S2-05 | P1 | Create `src/lib/system-prompt/personas.ts` |
| T-S2-06 | P1 | Create `src/lib/system-prompt/activity-modes.ts` |
| T-S2-07 | P1 | Create `src/lib/system-prompt/memory-block.ts` |
| T-S2-08 | P1 | Create `src/lib/system-prompt/refusal-taxonomy-block.ts` |
| T-S2-09 | P1 | Create `src/lib/system-prompt/index.ts` |
| T-S2-10 | P1 | Tests green; commit |

## S3 — Pre-LLM Moderation

| T-S3-01 | P1 | Failing test `tests/crisis-phrases.test.ts` |
| T-S3-02 | P1 | Failing test `tests/hazard-list.test.ts` |
| T-S3-03 | P1 | Failing test `tests/persona-drift-rules.test.ts` |
| T-S3-04 | P1 | Failing test `tests/openai-moderation-provider.test.ts` (fetch mocked) |
| T-S3-05 | P1 | Failing test `tests/moderation-pre-rule-layers.test.ts` |
| T-S3-06 | P1 | Failing test `tests/moderation-pre-provider.test.ts` |
| T-S3-07 | P1 | Implement `src/lib/crisis-phrases.ts` |
| T-S3-08 | P1 | Implement `src/lib/hazard-list.ts` |
| T-S3-09 | P1 | Implement `src/lib/persona-drift-rules.ts` |
| T-S3-10 | P1 | Implement `src/providers/openai-moderation-provider.ts` |
| T-S3-11 | P1 | Implement `src/providers/stub-moderation-provider.ts` |
| T-S3-12 | P1 | Implement `src/plugins/moderation-pre.ts` |
| T-S3-13 | P1 | Wire registration in `src/server.ts` |
| T-S3-14 | P1 | Tests green; commit |

## S4 — Post-LLM Moderation

| T-S4-01 | P1 | Failing test `tests/moderation-post-cadence.test.ts` |
| T-S4-02 | P1 | Failing test `tests/moderation-post-classifier.test.ts` |
| T-S4-03 | P1 | Failing test `tests/moderation-post-persona-drift.test.ts` |
| T-S4-04 | P1 | Implement `src/plugins/moderation-post.ts` (async-iterable transformer) |
| T-S4-05 | P1 | Wire registration in `src/server.ts` |
| T-S4-06 | P1 | Tests green; commit |

## S5 — Refusal-Policy

| T-S5-01 | P1 | Failing test `tests/refusal-policy-emit.test.ts` |
| T-S5-02 | P1 | Failing test `tests/refusal-policy-loop-escape.test.ts` |
| T-S5-03 | P1 | Failing test `tests/refusal-policy-counter-decay.test.ts` (fake timers) |
| T-S5-04 | P1 | Implement `src/plugins/refusal-policy.ts` |
| T-S5-05 | P1 | Refactor moderation-pre to use `app.refusalPolicy.emitRefusal` |
| T-S5-06 | P1 | Refactor moderation-post to use it too |
| T-S5-07 | P1 | Wire registration BEFORE moderation-pre in `server.ts` |
| T-S5-08 | P1 | Tests green; commit |

## S6 — Latency + Red-Team + Integration

| T-S6-01 | P1 | Failing test `tests/latency-streaming-markers.test.ts` |
| T-S6-02 | P1 | Edit `src/lib/latency-histogram.ts` — widen union |
| T-S6-03 | P1 | Create `tests/fixtures/red-team-prompts.json` (≥30 prompts) |
| T-S6-04 | P1 | Failing test `tests/red-team-suite.test.ts` |
| T-S6-05 | P1 | Failing test `tests/sandwich-integration.test.ts` |
| T-S6-06 | P1 | Ensure all pass (may iterate on rule patterns) |
| T-S6-07 | P1 | Full `pnpm test` green; commit |
| T-S6-08 | P2 | `git diff --name-only main..HEAD` shows only apps/gateway/** |

**Estimated complexity:** S1 low, S2 medium, S3 high, S4 medium, S5 medium, S6 medium-high.
