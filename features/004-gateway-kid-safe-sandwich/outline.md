# Outline — 004 Gateway Kid-Safe Sandwich

Slice the feature into 6 vertical slices. Strict sequential execution required (each slice extends `server.ts` registration or shared lib files).

---

## S1 — Refusal Copy Map & Foundations

**Goal:** Ship the `REFUSAL_COPY` map, the moderation-verdict Zod schema, and the additive widening of `RefusalSource` enum. Pure data + types only.

**Files added/edited:**
- ADD `apps/gateway/src/lib/refusal-copy.ts`
- ADD `apps/gateway/src/schemas/moderation-verdict.ts`
- EDIT `apps/gateway/src/schemas/audit-row.ts` (additive: extend `RefusalSource` enum)
- ADD `apps/gateway/tests/refusal-copy.test.ts`
- ADD `apps/gateway/tests/moderation-verdict-schema.test.ts`

**Exit:** `REFUSAL_COPY` is exhaustive over `RefusalReason`; verdict schema accepts a representative payload; all tests green.

---

## S2 — System-Prompt Assembler

**Goal:** Pure `assemblePrompt(args)` with 5 persona blocks (each containing the verbatim AP-20 scope clause), 5 activity-mode blocks, memory-block renderer, refusal-taxonomy-block.

**Files added:**
- `apps/gateway/src/lib/system-prompt/index.ts`
- `apps/gateway/src/lib/system-prompt/personas.ts`
- `apps/gateway/src/lib/system-prompt/activity-modes.ts`
- `apps/gateway/src/lib/system-prompt/memory-block.ts`
- `apps/gateway/src/lib/system-prompt/refusal-taxonomy-block.ts`
- `apps/gateway/tests/system-prompt.test.ts` (snapshot per archetype + structural assertions)

**Exit:** Snapshot tests pass for all 5 archetypes; every persona block contains the AP-20 verbatim clause; `assemblePrompt` produces a single deterministic string for given inputs.

---

## S3 — Pre-LLM Moderation Plugin

**Goal:** Pre-LLM moderation Fastify plugin (`moderation-pre.ts`) with three layers in order:
1. **Crisis-redirect rule** (AP-15) — short-circuit before anything else.
2. **Hazard-list intersection rule** (AP-19) — short-circuit.
3. **Persona-drift / injection rule** (AP-04 pre-LLM portion) — short-circuit.
4. **Provider call** (`ModerationProvider.moderate`) — only if no rule fired.

**Files added/edited:**
- ADD `apps/gateway/src/lib/crisis-phrases.ts`
- ADD `apps/gateway/src/lib/hazard-list.ts`
- ADD `apps/gateway/src/lib/persona-drift-rules.ts`
- ADD `apps/gateway/src/providers/openai-moderation-provider.ts`
- ADD `apps/gateway/src/providers/stub-moderation-provider.ts`
- ADD `apps/gateway/src/plugins/moderation-pre.ts`
- ADD `apps/gateway/tests/moderation-pre-rule-layers.test.ts`
- ADD `apps/gateway/tests/moderation-pre-provider.test.ts`
- ADD `apps/gateway/tests/openai-moderation-provider.test.ts` (fetch mocked)
- ADD `apps/gateway/tests/crisis-phrases.test.ts`
- ADD `apps/gateway/tests/hazard-list.test.ts`
- ADD `apps/gateway/tests/persona-drift-rules.test.ts`
- EDIT `apps/gateway/src/server.ts` (register `moderationPrePlugin`)

**Exit:** All AT-AP15-*, AT-AP19-*, AT-AP04-01, AT-PROV-* tests green; provider verdict written to audit `input_moderation`; rule-layer runs before HTTP call (verified by stub that throws if invoked when a rule should have fired).

---

## S4 — Post-LLM Sliding-Window Moderation Plugin

**Goal:** Async-iterable transformer plugin (`moderation-post.ts`) with hybrid cadence (sentence boundary OR 80 tokens) and single multi-category classifier folded with persona-drift detection.

**Files added/edited:**
- ADD `apps/gateway/src/plugins/moderation-post.ts`
- ADD `apps/gateway/tests/moderation-post-cadence.test.ts`
- ADD `apps/gateway/tests/moderation-post-classifier.test.ts`
- ADD `apps/gateway/tests/moderation-post-persona-drift.test.ts`
- EDIT `apps/gateway/src/server.ts` (register `moderationPostPlugin`)

**Exit:** AT-CAD-01/02, AT-AP04-02/03 tests green.

---

## S5 — Refusal-Policy Plugin (Loop-Escape + Crisis Helpers)

**Goal:** Per-session refusal-loop counter (AP-07), `emitRefusal(...)` helper that constructs the `refusal` SSE event + writes audit row + increments counter + emits sibling `cue` event when threshold reached.

**Files added/edited:**
- ADD `apps/gateway/src/plugins/refusal-policy.ts`
- ADD `apps/gateway/tests/refusal-policy-loop-escape.test.ts`
- ADD `apps/gateway/tests/refusal-policy-counter-decay.test.ts`
- ADD `apps/gateway/tests/refusal-policy-emit.test.ts`
- EDIT `apps/gateway/src/server.ts` (register `refusalPolicyPlugin` BEFORE `moderation-pre`; refactor S3-introduced plugin to use it)
- EDIT `apps/gateway/src/plugins/moderation-pre.ts` (route refusal emission through `app.refusalPolicy.emitRefusal`)

**Exit:** AT-AP07-01/02 + emit helper tests green.

---

## S6 — Latency Telemetry + Red-Team Suite + Integration

**Goal:** Extend `LatencyMetric` union; ship red-team starter suite (≥30 prompts) + runner; end-to-end integration test piping fake STT → pre → fake LLM stream → post → refusal-policy.

**Files added/edited:**
- EDIT `apps/gateway/src/lib/latency-histogram.ts` (widen union)
- ADD `apps/gateway/tests/latency-streaming-markers.test.ts`
- ADD `apps/gateway/tests/fixtures/red-team-prompts.json` (≥30 prompts)
- ADD `apps/gateway/tests/red-team-suite.test.ts`
- ADD `apps/gateway/tests/sandwich-integration.test.ts`

**Exit:** Full `pnpm test` green; red-team suite zero unfiltered failures; integration test exercises full sandwich.

---

## Slice Dependency Graph

```mermaid
graph LR
  S1 --> S2
  S1 --> S3
  S2 --> S3
  S3 --> S4
  S3 --> S5
  S4 --> S6
  S5 --> S6
```

S3 depends on S1 (refusal copy used in `emitRefusal`) and S2 (no — actually independent on prompt-assembler; but kept sequential to avoid `server.ts` merge conflicts).

## Slice Dependency Graph (Machine-Readable)

```yaml
slices:
  - id: S1
    name: refusal-copy-and-foundations
    depends_on: []
    parallelizable_with: []
  - id: S2
    name: system-prompt-assembler
    depends_on: [S1]
    parallelizable_with: []
  - id: S3
    name: moderation-pre-plugin
    depends_on: [S1]
    parallelizable_with: []
  - id: S4
    name: moderation-post-plugin
    depends_on: [S3]
    parallelizable_with: []
  - id: S5
    name: refusal-policy-plugin
    depends_on: [S3]
    parallelizable_with: []
  - id: S6
    name: latency-telemetry-and-redteam-and-integration
    depends_on: [S4, S5, S2]
    parallelizable_with: []
```

Sequential execution mandated by `server.ts` write conflicts across S3/S4/S5/S6 and shared lib edits.
