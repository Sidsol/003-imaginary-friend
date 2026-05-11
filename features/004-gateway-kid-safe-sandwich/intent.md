# Intent — 004 Gateway Kid-Safe Sandwich

**MUST READ first:** `spec.md`, `research.md`, `CONTEXT.md`, and `architecture.md` §5 / §9 AP-04 / §9 AP-07 / §9 AP-15 / §9 AP-19 / §9 AP-20.

## Metadata

```yaml
feature: 004-gateway-kid-safe-sandwich
project: 003-imaginary-friend
affected_repos: [imaginary-friend]
wave: W2
depends_on: [001-shared-types-schemas-and-providers, 003-gateway-foundation-and-auth]
consumed_by: [007-gateway-streaming-proxy]
```

---

## 1. Architectural Direction

Build the kid-safe sandwich as **four cohesive Fastify plugins + two pure modules + one provider implementation**, all under `apps/gateway/src/`:

```
apps/gateway/src/
  lib/
    refusal-copy.ts                  — REFUSAL_COPY map (pure data)
    system-prompt/
      index.ts                       — assemblePrompt(...) entry point
      personas.ts                    — 5 archetype blocks + scope clause
      activity-modes.ts              — 5 activity-mode blocks
      memory-block.ts                — render memory envelope into prompt
      refusal-taxonomy-block.ts      — refusal-taxonomy text constant
    hazard-list.ts                   — AP-19 hazard tokens + "try X yourself" matcher
    crisis-phrases.ts                — AP-15 phrase list + matcher
    persona-drift-rules.ts           — AP-04 pre-LLM rule (injection patterns)
    latency-histogram.ts             — EXTENDED: union now includes stt_ms / llm_ttft_ms / tts_first_audio_ms / end_to_end_ms
  plugins/
    moderation-pre.ts                — Fastify plugin: rule layer → provider; decorates app.moderationPre
    moderation-post.ts               — Fastify plugin: sliding-window async iterable transformer; decorates app.moderationPost
    refusal-policy.ts                — Fastify plugin: refusal-loop counter + crisis-redirect + emit helpers; decorates app.refusalPolicy
  providers/
    openai-moderation-provider.ts    — production ModerationProvider impl (fetch-based)
    stub-moderation-provider.ts      — test/dev stub
  schemas/
    moderation-verdict.ts            — Zod schema for the verdict JSON we write to audit
  server.ts                          — register the 3 new plugins AFTER sse, BEFORE routes
```

### Why this shape?

1. **Pure modules in `lib/`** are testable without Fastify (`assemblePrompt`, `REFUSAL_COPY`, hazard/crisis matchers). Trivial unit tests, no plugin boot.
2. **Plugins in `plugins/`** wrap the pure modules in Fastify decorators that handler code (in feature 007) consumes. Each plugin is `fp`-wrapped so decorators propagate.
3. **`providers/` directory mirrors the shared-types `providers/` convention.** OpenAI HTTP wiring is isolated; tests inject `StubModerationProvider`.
4. **Sliding-window post-LLM is an async-iterable transformer**, not a route. Signature: `moderatePost(stream: AsyncIterable<string>): AsyncGenerator<KidSafeResponse>`. Feature 007 wires it into its `/v1/turn` SSE route.

### Plugin-registration order (extends `server.ts`)

```
observability → request-id → audit-log → auth → rate-limit → sse →
  refusal-policy → moderation-pre → moderation-post →           ← NEW (this feature)
routes
```

**Rationale for order:**
- `refusal-policy` registers first because both moderation plugins call `app.refusalPolicy.emitRefusal(...)`.
- `moderation-pre` before `moderation-post` is conventional (pipeline order); they don't depend on each other.

---

## 2. Integration Seam for Feature 007

Feature 007 will own `POST /v1/turn`. From its handler it will call:

```ts
// 1. Pre-LLM
const preVerdict = await app.moderationPre.check(text, { sessionId, requestId });
if (preVerdict.refused) {
  reply.sse(app.refusalPolicy.emitRefusal({
    reason: preVerdict.reason,
    sessionId, requestId,
  }));
  return;
}

// 2. Assemble prompt
const systemPrompt = assemblePrompt({ companion, activityMode, memoryEnvelope });

// 3. Call LLM (feature 007 owns this) → AsyncIterable<string>
const llmStream = await app.llm.stream({ systemPrompt, userText: text });

// 4. Post-LLM sliding window
const safeStream = app.moderationPost.wrap(llmStream, { sessionId, requestId });

// 5. Pipe to SSE
reply.sse(safeStream);
```

**Exports (TypeScript module-level):**

- `assemblePrompt(args) → string` from `lib/system-prompt/index.ts`.
- `REFUSAL_COPY: Record<RefusalReason, string>` from `lib/refusal-copy.ts`.
- Plugin defaults: `moderationPrePlugin`, `moderationPostPlugin`, `refusalPolicyPlugin`.
- `OpenAIModerationProvider` from `providers/openai-moderation-provider.ts`.
- Type augmentation: `FastifyInstance` gains `moderationPre`, `moderationPost`, `refusalPolicy` decorators.

---

## 3. Anti-Pattern Anchors

| Anti-pattern | Where mitigated | Test coverage |
|---|---|---|
| **AP-04** (persona drift / prompt injection) — `architecture.md §9 AP-04` | `lib/persona-drift-rules.ts` (pre-LLM); `plugins/moderation-post.ts` (`persona_drift` category) | AT-AP04-01/02/03 |
| **AP-07** (refusal-loop trust break) — `architecture.md §9 AP-07` | `plugins/refusal-policy.ts` counter + cue emit | AT-AP07-01/02 |
| **AP-15** (crisis topic w/o escalation) — `architecture.md §9 AP-15` | `lib/crisis-phrases.ts` + `plugins/refusal-policy.ts` (rule layer in `moderationPre.check`) | AT-AP15-01/02 |
| **AP-19** (unsafe physical-action) — `architecture.md §9 AP-19` | `lib/hazard-list.ts` (rule layer in `moderationPre.check`) | AT-AP19-01/02/03 |
| **AP-20** (persona-as-authority) — `architecture.md §9 AP-20` | `lib/system-prompt/personas.ts` (verbatim scope clause in every archetype) | AT-AP20-01..06 |
| **AP-12** (analytics SDK leakage) — `architecture.md §9 AP-12` | No new analytics deps; `dep-allowlist.test.ts` gate stays green | (existing CI gate) |
| **Voice-data minimisation (SR-002)** — `pino` redact + source-scan gate | All moderation log lines omit transcript bytes | `no-transcript-bytes-in-logs.test.ts` |

Architecture anchors (use these slug-style fragment IDs when cross-linking):

- `{#streaming-voice-loop-pipeline}` → `architecture.md §5`
- `{#responsibilities-by-boundary}` → `architecture.md §5` table
- `{#ap-04}`, `{#ap-07}`, `{#ap-15}`, `{#ap-19}`, `{#ap-20}` → `architecture.md §9`

---

## 4. Activity-Mode Shuffle Hint — Encoding Decision

Per `research.md §7`, shared-types is frozen, so we cannot extend `KidSafeResponse.cue` with a `suggestActivity` field. Options considered:

**(A) Encode in `refusal.copy` as a structured suffix `[suggest:<mode>]`** — consumer (mobile) parses suffix to decide which activity to nudge.
**(B) Emit a sibling `cue` event with name `pulse` and `intensity` encoding the mode index** — fragile.
**(C) Add new field to shared-types** — forbidden in this feature.

**Decision: A** — encode as suffix `[suggest:<mode>]` appended to `refusal.copy` ONLY on the 3rd consecutive same-topic refusal (i.e., when the refusal-loop-escape fires). This is forward-compatible: if shared-types later adds the field, we strip the suffix and use the typed field. Audit row records the activity hint structurally in `output_moderation` JSON.

---

## 5. OpenAI Moderation Wiring

- Use native `globalThis.fetch` (Node 22) — NOT the `openai` SDK — to keep dependency surface minimal. The `openai` SDK is already pulled in by feature 003 for future LLM use, but the moderation API is a single POST and not worth coupling.
- URL: `https://api.openai.com/v1/moderations`.
- Auth: `Bearer ${config.OPENAI_API_KEY}`.
- Body: `{ model: "omni-moderation-latest", input: <text> }`.
- Response → `ModerationResult` shape (`flagged`, `categories`, `scores`).
- Network errors: best-effort → `flagged=false` + log a `pino.warn` with `kind: "moderation_provider_error"` (no transcript bytes); audit row `error` field set; **fail-open** is documented as the PoC posture (rationale: a hard refuse-on-error would brick the gateway during transient OpenAI outages; this is acceptable for supervised demos and explicitly noted in `intent.md` as a PoC-only trade-off, future hardening tracked).

---

## 6. Telemetry Extension

`lib/latency-histogram.ts`:

```ts
export type LatencyMetric =
  | "session_start_ms"
  | "session_refresh_ms"
  | "stt_ms"
  | "llm_ttft_ms"
  | "tts_first_audio_ms"
  | "end_to_end_ms";
```

Additive change; no caller in 003 breaks. The four new metrics are observed by feature 007 at runtime; this feature wires the *capacity* + the `/health/deep` exposure.

---

## 7. Risks & Trade-offs

- **Fail-open on moderation provider error** — documented PoC posture (§5 above).
- **Rule-layer regex vs. classifier** — the rule layer is intentionally cheap and over-triggers (e.g., "knife" + "you" might falsely fire). Mitigation: tight templates (`/\btry\s+(?:to\s+)?\w+\s+yourself\b/i` etc.), and the post-LLM classifier as a backstop.
- **In-memory refusal-loop counter** — does not survive restart; acceptable for supervised demo (per CONTEXT.md OQ-remaining-2).
- **Hybrid cadence cost** — ~12–15× provider calls per long monologue (spec §5 OQ-1 rationale). Future: learned debouncer.

---

## 8. Out of Scope (verbatim from spec.md §4)

- `POST /v1/turn` streaming proxy (feature 007).
- Mobile code (feature 005+).
- Memory persistence (feature 005).
- Companion picker UI (feature 006).

---

## 9. Reviewer Findings

### Intent Review Gate (autopilot self-review)

Reviewed `intent.md` against `spec.md`, `research.md`, `architecture.md` §5 + AP-04/07/15/19/20. Findings:

- **[medium] Fail-open on moderation provider error** — documented PoC posture; reviewer accepts on the basis that this is *explicit* and tied to architecture §7 supervised-demo posture, and that the AP-19/AP-15 rule layers run BEFORE the provider call (so the most dangerous classes never depend on the provider being up). **Resolution:** keep fail-open; record in audit row `error` field; revisit in feature 007 once retry policy is in place.
- **[medium] Activity-mode shuffle hint encoded in copy suffix** — reviewer notes risk that mobile consumers may render the suffix literally to the child. **Resolution:** spec the suffix format precisely (`[suggest:<mode>]`) and the *mobile* parser is a feature-005/007 responsibility; document in this intent. Audit row records the structural fact via `output_moderation.suggest_activity`.
- **[low] `LatencyMetric` union widening is a breaking change to enum value space** — reviewer confirms additive (existing consumers' switch statements remain valid; new metrics simply unused by 003 code).
- **[low] `RefusalSource` Zod enum (in audit-row.ts) is narrower than the runtime set this feature writes** — reviewer notes the DB column is plain TEXT and the Zod schema marks `refusal_source` as `RefusalSource.optional()`. To keep the audit-row.ts schema untouched (frozen-by-003 spirit), this feature writes refusal_source via the `Partial<AuditRow>` overload that accepts the wider string set (the Zod parse currently runs; `RefusalSource` would reject the new values). **Resolution:** Use the column directly via a small helper `app.audit.recordRefusal(...)` that builds an unvalidated row (bypassing the optional-typed `refusal_source` field by passing it as untyped string). Actually — simpler: extend the local `RefusalSource` enum within this feature's plugins by passing the string through the `error` field as a fallback. **Cleaner solution:** the existing `AuditRow.parse({ ... refusal_source: <new value> })` will fail Zod validation. Two paths: (a) accept this finding and add the new values to `RefusalSource` enum **in `schemas/audit-row.ts`** — but that's in 003's frozen surface, and the schema *is* extensible (additive enum widening). Since `apps/gateway/src/schemas/audit-row.ts` is in this feature's touch zone (`apps/gateway/**`) and 003 is complete, **additive widening is permitted**. **Resolution:** add `moderation_pre`, `moderation_post`, `crisis_rule`, `hazard_rule`, `persona_drift`, `refusal_loop_escape` as new `RefusalSource` enum values in `schemas/audit-row.ts`. This is an additive change (no existing tests assert the exhaustive enum value set), backward compatible.

**Verdict: passed.** No `high` findings. Medium/low resolutions captured above.
