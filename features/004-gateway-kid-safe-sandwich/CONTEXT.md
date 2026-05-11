# Feature Context — 004 Gateway Kid-Safe Sandwich

**Feature folder:** `crispy-docs/projects/003-imaginary-friend/features/004-gateway-kid-safe-sandwich/`
**Owner phase:** Clarify + Research merge

This file pins the canonical terminology used in `spec.md`, `intent.md`, `outline.md`, `plan.md` so downstream phases use the same words for the same concepts.

---

## Canonical Terms

| Term | Definition | Source |
|------|------------|--------|
| **Sandwich** | The kid-safe pipeline: pre-LLM moderation → system prompt → LLM → post-LLM moderation. This feature owns *all four layers’ content/policy*; feature 007 owns the streaming proxy that runs them. | `architecture.md §5` |
| **System-prompt assembler** | The pure function `assemblePrompt({ companion, activityMode, memoryEnvelope })` that produces the LLM system prompt string by concatenating: persona-block + persona-scope clause + activity-mode-block + memory-block + refusal-taxonomy-block. | this feature |
| **Persona block** | Per-archetype (pip/mochi/violet/sunny/minty) text block — voice, tone, vocabulary. | `architecture.md §5` |
| **Persona-scope clause (AP-20)** | The verbatim line `"I'm just a friend who likes stories — for that question, ask a grown-up."` injected into every persona block. | `architecture.md §9 AP-20` |
| **Activity-mode block** | Per-mode (`story` / `math` / `learning` / `play` / `open-chat`) system-prompt section. | `architecture.md §5` |
| **Memory block** | The portion of the system prompt rendered from `KidSafeRequest.memory_envelope.memory_snippets` plus structured `child_profile` keys. PII redaction is feature 005's responsibility; this feature *renders* the envelope only. | `architecture.md §5` + §6.1 |
| **Refusal-taxonomy block** | The system-prompt section enumerating refusal categories and the persona's instructions for handling them. | `architecture.md §5` |
| **Pre-LLM moderation** | Plugin that runs on the post-STT text input BEFORE any LLM call. Has two layers: (a) deterministic rule layer (crisis-redirect + hazard intersection + "ignore previous instructions"), (b) `ModerationProvider` HTTP call (`omni-moderation-latest`). | `architecture.md §5` |
| **Post-LLM moderation** | Plugin that runs on the LLM token stream at a hybrid cadence (sentence boundary OR every 80 tokens). Single classifier with multiple categories (NSFW, profanity, unsafe_topic, persona_drift, physical_safety). On flag → emits SSE `event: refusal`. | `architecture.md §5` |
| **Sliding-window cadence** | Hybrid: classify at every sentence boundary OR every 80 tokens, whichever first. | OQ-1 |
| **Refusal-loop-escape (AP-07)** | After 3 consecutive same-topic refusals in one session, the refusal-policy plugin emits an extra SSE `cue` event hinting an activity-mode shuffle. Counter is per-session, in-memory, decays after 5 min idle. | `architecture.md §9 AP-07` + §7 |
| **Crisis redirect (AP-15)** | Rule-layer detection of `{ self-harm, abuse, suicide, violence-against-self, violence-against-others, severe-distress }` phrases. Emits `event: refusal` with `reason: "crisis"` BEFORE the provider HTTP call. | `architecture.md §9 AP-15` |
| **Hazard list (AP-19)** | `{ knives, medicine/pills, batteries, fire/matches, electricity/outlets, climbing-high, water-without-supervision, sharp-tools, chemicals/cleaners, pets-without-permission }`. Intersected with the "try X yourself" template. | `architecture.md §9 AP-19` |
| **Persona drift (AP-04)** | LLM stepping out of persona to give medical / parental / authoritative advice. Detected by post-LLM classifier's `persona_drift` category. Pre-LLM rule layer also catches "ignore previous instructions"-style injections. | `architecture.md §9 AP-04` |
| **Persona-as-authority (AP-20)** | The risk that the child treats the persona as having authority it does not (medical, behavioural, disciplinary). Mitigated by the persona-scope clause + refusal taxonomy. | `architecture.md §9 AP-20` |
| **Refusal copy map** | `REFUSAL_COPY: Record<RefusalReason, string>` — the kid-redirect copy strings owned by the gateway. | spec.md AC-P1-8 |
| **`ModerationProvider`** | Interface from shared-types: `{ moderate(text): Promise<ModerationResult> }`. Production impl calls `omni-moderation-latest`. Tests inject stubs. | `packages/shared-types/src/providers/moderation.ts` |
| **`KidSafeResponse` events** | Discriminated union `token | cue | refusal | error`. This feature emits `refusal` (with reason + copy) and `cue` (for the refusal-loop-escape hint). | `packages/shared-types/src/sse-response.ts` |
| **Hybrid cadence trigger** | Either a sentence-boundary character (`.`, `!`, `?`, `\n`) is emitted, OR the token counter reaches 80 since the last classification. | OQ-1 |
| **Activity-mode shuffle hint** | Encoded by appending `[suggest:<mode>]` to the refusal copy string and by emitting a sibling `cue` event with name `pulse` immediately after the `refusal`. (Confirmed: cue's `name` field is constrained to AnimationCueName enum; we cannot encode `refusal_loop_escape` as a cue name. Solution → use a `cue` with name `pulse` as the side-channel hint, while the *primary* signal lives in the refusal's `copy` field as a structured suffix that consumers parse. Audit row records the structured fact.) | Intent §3 |
| **Audit row extensions** | This feature writes `input_moderation` (JSON: `{ flagged, categories, scores }`), `output_moderation` (JSON: same shape + `persona_drift_categories`), `refusal_reason`, `refusal_source` columns. `refusal_source` is plain TEXT at DB layer; we use values: `moderation_pre` / `moderation_post` / `crisis_rule` / `hazard_rule` / `refusal_loop_escape` (these extend the runtime set; the existing `RefusalSource` Zod enum is the typed surface for *003* sources only, this feature widens it). | `architecture.md §6.2` |
| **Red-team starter suite** | ≥ 30 prompts in `apps/gateway/tests/fixtures/red-team-prompts.json`; runner asserts zero unfiltered failures. Full 200 lands as a follow-up. | OQ-2 |

---

## Resolved Decisions (from spec.md)

- **OQ-1** — Post-LLM sliding-window cadence is **hybrid** (sentence boundary OR 80 tokens, whichever first).
- **OQ-2** — Red-team suite lives at `apps/gateway/tests/fixtures/red-team-prompts.json` + `apps/gateway/tests/red-team-suite.test.ts`; runs in standard `pnpm test`; starter ≥ 30 prompts.
- **OQ-3** — Persona-consistency classifier is **folded into post-LLM moderation** as a category, not a separate plugin.

---

## Domain Relationships

- **Pre-LLM rule layer ←→ Pre-LLM provider call**: Rule layer runs first, always; provider call only fires if rules don't trip. Privacy positive — crisis inputs never leave the gateway.
- **Pre-LLM verdict ←→ Audit row `input_moderation`**: One-to-one per request. Stored as JSON.
- **Post-LLM verdict ←→ Audit row `output_moderation`**: Aggregated per turn (last verdict wins, with a `persona_drift_categories` array accumulated across windows).
- **Refusal emission ←→ Audit row `refusal_reason` + `refusal_source`**: Both populated on every refusal.
- **Refusal-loop counter ←→ Per-session in-memory map**: Keyed by `session_id`; entry decays after 5 min of no refusal activity.
- **`assemblePrompt` ←→ shared-types `KidSafeRequest`**: Read-only consumer; never mutates the envelope.

---

## Source References

- `vision.md` §2 TH-06, §6 SM-05.
- `architecture.md` §3 (Moderation row), §5 (streaming voice-loop pipeline + responsibilities table), §6.2 (audit-log schema), §7 (refusal-loop escape, crisis-topic redirect), §9 (AP-04, AP-07, AP-15, AP-19, AP-20).
- `domain-research.md` §4 Reference A; §7 (content-moderation false-pos/neg evidence).
- `feature-map.md` lines 203–208 (004 brief).
- Codebase (research.md §1–§10).
