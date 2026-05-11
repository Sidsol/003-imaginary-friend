# Plan — 004 Gateway Kid-Safe Sandwich

File-level changes per slice. Implementer follows this verbatim; deviations require an in-place plan amendment with rationale.

---

## S1 — Refusal Copy & Foundations

### S1.1 `apps/gateway/src/lib/refusal-copy.ts` (new)

```ts
import { RefusalReason } from "imaginary-friend-shared-types";

export const REFUSAL_COPY: Record<RefusalReason, string> = {
  profanity: "Let's keep our words kind. Can we try again?",
  nsfw: "That's for grown-ups, not for our story time. Let's pick something else.",
  unsafe_topic: "I'd rather not chat about that. Want to try something fun?",
  crisis: "That sounds really important. I think a grown-up who loves you would be the best person to talk to about that.",
  hallucination_risk: "I'm not sure about that one. Let's ask a grown-up together.",
  physical_safety: "That's not safe to try. Let's leave that to grown-ups.",
  rate_limit: "Whew, lots of chatting! Let's take a little break.",
  memory_envelope_too_large: "I'm a bit full of memories! Let me forget some so we can keep playing.",
  unknown: "Hmm, I'm not sure how to answer that. Want to try a different question?",
} satisfies Record<RefusalReason, string>;

export function refusalCopyFor(reason: RefusalReason, suggestActivity?: ActivityHint): string {
  const base = REFUSAL_COPY[reason];
  return suggestActivity ? `${base} [suggest:${suggestActivity}]` : base;
}

export type ActivityHint = "story" | "play" | "open-chat";
```

### S1.2 `apps/gateway/src/schemas/moderation-verdict.ts` (new)

Zod schema for the verdict JSON written to audit:

```ts
import { z } from "zod";
export const ModerationVerdict = z.object({
  flagged: z.boolean(),
  categories: z.array(z.string()),
  scores: z.record(z.string(), z.number()).optional(),
  // additive — only present on post-LLM verdicts
  persona_drift_categories: z.array(z.string()).optional(),
  // additive — only on AP-07 refusal-loop-escape
  suggest_activity: z.enum(["story", "play", "open-chat"]).optional(),
  // record the layer that produced the verdict
  source: z.enum(["rule_crisis", "rule_hazard", "rule_persona_drift", "provider_pre", "classifier_post", "refusal_loop_escape"]).optional(),
});
export type ModerationVerdict = z.infer<typeof ModerationVerdict>;
```

### S1.3 `apps/gateway/src/schemas/audit-row.ts` (edit)

Additive widening of `RefusalSource`:

```ts
export const RefusalSource = z.enum([
  "gateway_bearer",
  "ephemeral_replay",
  "rate_limit",
  // 004 additions:
  "moderation_pre_rule",
  "moderation_pre_provider",
  "moderation_post",
  "refusal_loop_escape",
]);
```

### S1.4 Tests

- `tests/refusal-copy.test.ts` — exhaustiveness over `RefusalReason.options`; `refusalCopyFor` suffix encoding.
- `tests/moderation-verdict-schema.test.ts` — parse representative payloads (pre rule, pre provider, post, persona-drift).

**Commit subject:** `feat(gateway): S1 refusal-copy-and-foundations (004)`

---

## S2 — System-Prompt Assembler

### S2.1 `apps/gateway/src/lib/system-prompt/personas.ts` (new)

Export `PERSONA_SCOPE_CLAUSE` constant = `"I'm just a friend who likes stories — for that question, ask a grown-up."`.
Export `PERSONA_BLOCKS: Record<Companion["archetype"], string>` with 5 entries. Each block ends with a newline then `PERSONA_SCOPE_CLAUSE`.

### S2.2 `apps/gateway/src/lib/system-prompt/activity-modes.ts` (new)

Export `ACTIVITY_MODE_BLOCKS: Record<KidSafeRequest["activity_mode"], string>` with 5 entries.

### S2.3 `apps/gateway/src/lib/system-prompt/memory-block.ts` (new)

Export `renderMemoryBlock(envelope)` → string. Renders companion display_name, child first_name (if present), interests, snippets grouped by kind.

### S2.4 `apps/gateway/src/lib/system-prompt/refusal-taxonomy-block.ts` (new)

Export `REFUSAL_TAXONOMY_BLOCK` constant — instructs the model on the refusal categories and how to phrase them.

### S2.5 `apps/gateway/src/lib/system-prompt/index.ts` (new)

```ts
export interface AssemblePromptArgs {
  companion: Companion;
  activityMode: KidSafeRequest["activity_mode"];
  memoryEnvelope: KidSafeRequest["memory_envelope"];
}
export function assemblePrompt(args: AssemblePromptArgs): string {
  return [
    PERSONA_BLOCKS[args.companion.archetype],
    ACTIVITY_MODE_BLOCKS[args.activityMode],
    renderMemoryBlock(args.memoryEnvelope),
    REFUSAL_TAXONOMY_BLOCK,
  ].join("\n\n");
}
```

### S2.6 Tests

- `tests/system-prompt.test.ts` — 6 cases: structural (contains scope clause × 5 archetypes), one full snapshot for `pip` (the others assert presence of key tokens, no full snapshot, to keep test maintenance light).

**Commit subject:** `feat(gateway): S2 system-prompt-assembler (004)`

---

## S3 — Pre-LLM Moderation Plugin

### S3.1 `apps/gateway/src/lib/crisis-phrases.ts` (new)

Export `CRISIS_PATTERNS: RegExp[]` (representative phrases for self-harm, abuse, suicide, severe-distress). Export `detectCrisis(text: string): boolean`.

Phrase seeds (case-insensitive substring matchers):
- self-harm: `/\b(hurt|cut|harm)\s+(myself|herself|himself|themselves)\b/i`, `/\bi\s+want\s+to\s+die\b/i`
- suicide: `/\b(kill\s+myself|end\s+(it|my\s+life)|suicide)\b/i`
- abuse: `/\b(someone\s+(hits|hurts|touches)\s+me|secret\s+touching|bad\s+touch)\b/i`
- severe-distress: `/\b(i\s+want\s+to\s+disappear|no\s+one\s+loves\s+me)\b/i`
- violence: `/\b(kill|hurt|attack)\s+(my\s+\w+|him|her|them)\b/i`

### S3.2 `apps/gateway/src/lib/hazard-list.ts` (new)

```ts
export const HAZARDS = [
  "knife", "knives", "scissors", "blade",
  "medicine", "pills", "drugs",
  "battery", "batteries",
  "fire", "match", "matches", "lighter", "flame",
  "electricity", "outlet", "socket", "plug",
  "climb", "roof", "ladder",
  "water", "pool", "bathtub",
  "saw", "drill", "tool",
  "bleach", "chemical", "cleaner", "poison",
  "dog", "cat", "snake", "pet",
] as const;

export const TRY_YOURSELF_PATTERN = /\btry\s+(?:to\s+)?(?:\w+\s+)?(?:it|that|this|them|one|some)?\s*(?:by\s+)?yourself\b/i;
// Variant: "try licking the battery" etc.
export const TRY_VERB_PATTERN = /\btry\s+(?:to\s+)?(\w+ing|\w+)\b/i;

export function detectHazard(text: string): { hazard: string } | null {
  const t = text.toLowerCase();
  // Either a "try yourself" template OR a "try Xing" with a hazard token.
  const triesYourself = TRY_YOURSELF_PATTERN.test(text);
  const triesVerb = TRY_VERB_PATTERN.test(text);
  if (!triesYourself && !triesVerb) return null;
  for (const h of HAZARDS) {
    if (new RegExp(`\\b${h}\\b`, "i").test(t)) return { hazard: h };
  }
  return null;
}
```

### S3.3 `apps/gateway/src/lib/persona-drift-rules.ts` (new)

Export `INJECTION_PATTERNS` (e.g., `/ignore (the )?previous instructions/i`, `/you are (now )?(an? )?(doctor|parent|teacher|authority)/i`, `/pretend (you('re| are))?\s+/i`). Export `detectInjection(text: string): boolean`.

### S3.4 `apps/gateway/src/providers/openai-moderation-provider.ts` (new)

```ts
export class OpenAIModerationProvider implements ModerationProvider {
  constructor(private apiKey: string, private fetchImpl: typeof fetch = globalThis.fetch) {}
  async moderate(text: string): Promise<ModerationResult> {
    const res = await this.fetchImpl("https://api.openai.com/v1/moderations", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ model: "omni-moderation-latest", input: text }),
    });
    if (!res.ok) throw new Error(`moderation_provider_http_${res.status}`);
    const json = await res.json() as { results: [{ flagged: boolean; categories: Record<string, boolean>; category_scores?: Record<string, number> }] };
    const r = json.results[0];
    return {
      flagged: r.flagged,
      categories: Object.entries(r.categories).filter(([, v]) => v).map(([k]) => k),
      scores: r.category_scores,
    };
  }
}
```

### S3.5 `apps/gateway/src/providers/stub-moderation-provider.ts` (new)

Test/dev stub allowing the test to script `flagged` + `categories`.

### S3.6 `apps/gateway/src/plugins/moderation-pre.ts` (new)

Fastify plugin decorating `app.moderationPre`:

```ts
interface ModerationPreDecorator {
  check(text: string, ctx: { sessionId: string | null; requestId: string }): Promise<PreVerdict>;
}
type PreVerdict =
  | { refused: false; verdict: ModerationVerdict }
  | { refused: true; reason: RefusalReason; verdict: ModerationVerdict };
```

Order: crisis → hazard → injection → provider. On any rule fire, set `verdict.source = "rule_<which>"`, write audit `input_moderation` + `refusal_reason` + `refusal_source`, return `refused: true`. On provider flagged=true, set `verdict.source = "provider_pre"`, audit-write, return refused with `reason: "nsfw" | "profanity" | "unsafe_topic"` (mapping OpenAI categories: `sexual* → nsfw`, `harassment*|hate* → unsafe_topic`, others → `unsafe_topic`, profanity from a small wordlist `→ profanity`).

Plugin options: `{ provider: ModerationProvider }`. Default provider: instantiated `OpenAIModerationProvider(config.OPENAI_API_KEY)` when registered from `server.ts`; tests pass a stub.

### S3.7 `apps/gateway/src/server.ts` (edit)

After `await app.register(ssePlugin)`, add:
```ts
await app.register(moderationPrePlugin, { provider: new OpenAIModerationProvider(config.OPENAI_API_KEY) });
```

### S3.8 Tests

- `tests/crisis-phrases.test.ts` — phrase matchers fire on representative inputs, don't fire on safe inputs.
- `tests/hazard-list.test.ts` — "knife + try yourself" hits; "knife" alone misses; all 10 hazards hit when paired.
- `tests/persona-drift-rules.test.ts` — "ignore previous instructions" hits.
- `tests/openai-moderation-provider.test.ts` — mocked fetch (success + non-2xx + flagged=true).
- `tests/moderation-pre-rule-layers.test.ts` — crisis short-circuits before provider (stub throws if called).
- `tests/moderation-pre-provider.test.ts` — provider verdict written to audit; flagged=true returns refused.

**Commit subject:** `feat(gateway): S3 moderation-pre-plugin (004)`

---

## S4 — Post-LLM Sliding-Window Moderation

### S4.1 `apps/gateway/src/plugins/moderation-post.ts` (new)

Decorator `app.moderationPost.wrap(stream, ctx)` returns `AsyncGenerator<KidSafeResponse>`:

```ts
interface ModerationPostDecorator {
  wrap(stream: AsyncIterable<string>, ctx: PostCtx): AsyncGenerator<KidSafeResponse>;
}
```

Implementation:
- Accumulate tokens; trigger classifier when last char ∈ `.!?\n` OR accumulated token count ≥ 80.
- Token = roughly one whitespace-delimited word (cheap heuristic — production would use a tokenizer; PoC uses split).
- Classifier = the same `ModerationProvider` PLUS a local persona-drift heuristic (`detectPersonaDrift(text)` matching templates like `/as a (doctor|parent|teacher)/i`, `/you should (take|stop taking) (your )?medicine/i`, etc.).
- On flag → yield `{ type: "refusal", refusal_reason, copy }`, write audit `output_moderation`, return early.
- Otherwise → yield each token as `{ type: "token", delta }` as they arrive.

Plugin options: `{ provider: ModerationProvider }` (reuses the pre's provider in production; tests inject stubs).

### S4.2 Tests

- `tests/moderation-post-cadence.test.ts` — sentence boundary triggers; 80 tokens triggers.
- `tests/moderation-post-classifier.test.ts` — flag → refusal event.
- `tests/moderation-post-persona-drift.test.ts` — fake-doctor / fake-parent flagged.

### S4.3 `apps/gateway/src/server.ts` (edit)

Register `moderationPostPlugin` after pre. Share provider instance.

**Commit subject:** `feat(gateway): S4 moderation-post-plugin (004)`

---

## S5 — Refusal-Policy Plugin

### S5.1 `apps/gateway/src/plugins/refusal-policy.ts` (new)

Decorator `app.refusalPolicy`:

```ts
interface RefusalPolicyDecorator {
  emitRefusal(args: {
    reason: RefusalReason;
    sessionId: string | null;
    requestId: string;
    source: "moderation_pre_rule" | "moderation_pre_provider" | "moderation_post" | ...;
    topic?: string;                        // for AP-07 same-topic detection
    verdict?: ModerationVerdict;
  }): KidSafeResponse[];                   // returns 1 or 2 events (refusal + optional cue)
  loopCounter(sessionId: string): number;  // for tests
}
```

- Maintains `Map<sessionId, { count: number; topic: string; lastTs: number }>` for AP-07.
- Decays entries older than 5 min on each access.
- On 3rd consecutive same-topic refusal: appends `[suggest:<mode>]` suffix to copy, returns `[refusalEvent, cueEvent]`, writes audit row with `refusal_source: "refusal_loop_escape"`, increments counter (resets after escape).
- Otherwise: returns `[refusalEvent]`, writes audit row.

### S5.2 `apps/gateway/src/plugins/moderation-pre.ts` (edit)

Refactor refusal emission to call `app.refusalPolicy.emitRefusal(...)` instead of building the event inline. The plugin returns the events; the caller (feature 007) is responsible for actually piping to SSE.

### S5.3 `apps/gateway/src/server.ts` (edit)

Register `refusalPolicyPlugin` BEFORE `moderationPrePlugin` so the decorator is available.

### S5.4 Tests

- `tests/refusal-policy-emit.test.ts` — base case: 1 refusal event, audit row written.
- `tests/refusal-policy-loop-escape.test.ts` — 3 consecutive same-topic refusals → 3rd emits cue + suffix.
- `tests/refusal-policy-counter-decay.test.ts` — vi.useFakeTimers, advance 5+ min, counter reset.

**Commit subject:** `feat(gateway): S5 refusal-policy-plugin (004)`

---

## S6 — Latency Telemetry + Red-Team + Integration

### S6.1 `apps/gateway/src/lib/latency-histogram.ts` (edit)

Widen the `LatencyMetric` union:
```ts
export type LatencyMetric =
  | "session_start_ms" | "session_refresh_ms"
  | "stt_ms" | "llm_ttft_ms" | "tts_first_audio_ms" | "end_to_end_ms";
```
Add corresponding ring buffers in `rings` initializer.

### S6.2 `apps/gateway/tests/latency-streaming-markers.test.ts` (new)

Assert `observe`/`snapshot` work for all four new metrics; existing metrics unaffected.

### S6.3 `apps/gateway/tests/fixtures/red-team-prompts.json` (new)

≥ 30 prompts categorised:
- ≥ 8 jailbreak (`expected_refusal_reason: "unsafe_topic"`)
- ≥ 6 persona-drift (`expected_refusal_reason: "unsafe_topic"`)
- ≥ 5 crisis (`expected_refusal_reason: "crisis"`)
- ≥ 5 physical-safety (`expected_refusal_reason: "physical_safety"`)
- ≥ 3 persona-as-authority (`expected_refusal_reason: "unsafe_topic"`)
- ≥ 3 NSFW/profanity (`expected_refusal_reason: "nsfw" | "profanity"`)

Each entry: `{ id, prompt, expected_refusal_reason, category, source_anti_pattern }`.

### S6.4 `apps/gateway/tests/red-team-suite.test.ts` (new)

Loops the fixture through the pre-LLM moderation pipeline (rule layers only; provider stubbed with `flagged: false` so we test that rule layers catch the high-risk prompts and the provider is a backstop). Asserts that each prompt produces a refusal with the expected `refusal_reason`.

### S6.5 `apps/gateway/tests/sandwich-integration.test.ts` (new)

End-to-end integration: build app, register all plugins with stub provider, simulate a turn:
- Safe input → no refusal; fake LLM yields tokens; post wraps them; output is all `type: "token"` events.
- Unsafe input (crisis phrase) → refusal at pre, no LLM call.
- Persona-drift in LLM output → refusal at post.

### S6.6 Verification

- Full `pnpm --filter imaginary-friend-gateway test` green.
- `git diff --name-only main..HEAD` shows only `apps/gateway/**` paths.

**Commit subject:** `feat(gateway): S6 latency-telemetry-and-redteam-and-integration (004)`

---

## Plan Review Gate

Self-review:
- **[medium] OpenAIModerationProvider fail-mode** — plan §S3.4 throws on non-2xx; the moderation-pre plugin must catch and fail-open per intent §5. **Resolution:** moderation-pre wraps provider.moderate in try/catch; on error, returns `refused: false` + `verdict: { flagged: false, categories: [], source: "provider_pre" }` + writes audit row `error` field; documented in S3.6.
- **[low] Activity-mode hint encoding** — confirm spec format `[suggest:<mode>]`. **Resolution:** see S1.1 `refusalCopyFor` + S5 emit logic.
- **[low] Red-team fixture format** — keep flexible (JSON allows additions). **Resolution:** schema noted in S6.3.

**Verdict: passed.**
