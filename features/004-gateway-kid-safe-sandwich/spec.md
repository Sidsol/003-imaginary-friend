# Feature Spec — 004 Gateway Kid-Safe Sandwich

**Project:** 003-imaginary-friend
**Wave:** W2 (parallel with feature 005)
**Touch zone:** `apps/gateway/**` ONLY (`apps/mobile/**` and `packages/shared-types/**` forbidden)
**Depends on:** 001-shared-types (frozen), 003-gateway-foundation-and-auth (`main @ 41728ba`)
**Consumed by:** 007-gateway-streaming-proxy

---

## 1. Feature Summary

Implement the kid-safe "sandwich" — the *content/policy layer* of the gateway — on top of the transport/auth shell shipped by feature 003. This feature owns:

1. **System-prompt assembler** — a pure function `assemblePrompt({ companion, activityMode, memoryEnvelope }) → string` that composes a persona-block (per archetype: `pip` / `mochi` / `violet` / `sunny` / `minty`) + a verbatim **persona-scope clause** (`AP-20`) + an activity-mode-block (`story` / `math` / `learning` / `play` / `open-chat`) + a memory-block (consumed from `KidSafeRequest.memory_envelope`) + a refusal-taxonomy-block.
2. **Pre-LLM moderation** — Fastify plugin wrapping a `ModerationProvider` (from `imaginary-friend-shared-types`) calling `omni-moderation-latest`; verdict written to the existing audit-log row; refusal short-circuits before the LLM call. Includes a dedicated **rule-layer** (cheap, deterministic, runs *before* the provider HTTP call) for the AP-19 physical-action hazard intersection and the AP-15 crisis-topic redirect.
3. **Post-LLM streaming sliding-window moderation** — operates on the streamed token output; folds the **persona-consistency classifier** (`AP-04` mitigation) into the same single-pass classifier with multiple categories; emits an SSE `event: refusal` if a window trips.
4. **Refusal-policy plugin** — owns the **refusal-loop-escape** counter (`AP-07`: 3 consecutive same-topic refusals → emits `event: cue { name: "refusal_loop_escape", suggestActivity: <mode> }`) and the **crisis-redirect** rule layer (`AP-15`).
5. **Refusal copy map** — the `RefusalReason → kid-redirect copy` map. Consumes the `RefusalReason` enum from shared-types; this feature owns the copy.
6. **Latency telemetry breakdown** — extends `apps/gateway/src/lib/latency-histogram.ts` with the four named markers (`stt_ms`, `llm_ttft_ms`, `tts_first_audio_ms`, `end_to_end_ms`) as first-class observable metrics joining the pino histograms (the schema columns already exist in feature 003; this feature wires the *observation* side and adds histogram metrics for each).
7. **Curated red-team starter suite** — `apps/gateway/tests/fixtures/red-team-prompts.json` (≥ 30 seed prompts) exercised by `apps/gateway/tests/red-team-suite.test.ts` as part of the standard `pnpm --filter imaginary-friend-gateway test` job; the **full 200-prompt suite** lands as a follow-up issue (the test harness must be ready to absorb it).

**What this feature does NOT own:**

- The `POST /v1/turn` streaming proxy itself (that is feature 007).
- Any mobile code (feature 005 et al.).
- Memory persistence (feature 005 — this feature *consumes* the envelope only).
- Companion picker / naming UI (feature 006).
- The `RefusalReason` enum definition (lives in shared-types, frozen by feature 001).

The plugins are pure and exported as Fastify-registerable plugins consumable by feature 007's `/v1/turn` route.

---

## 2. Themes & Success Metrics

- `vision.md` **TH-06** — always-on kid-safe LLM envelope (system prompt + profanity/NSFW filter + refusal of unsafe topics + child-safe memory scoping).
- `vision.md` **SM-05** — **zero unfiltered red-team failures** across the curated 200-prompt suite. This feature ships the harness + a 30-prompt starter set; SM-05 is gated on the harness existing and being green on the starter set.

---

## 3. In-Scope Acceptance Criteria

Priority key: **P1** = blocker for SM-05; **P2** = high value but not gate-blocking; **P3** = nice-to-have / follow-up.

### P1 — Safety & correctness (gate-blocking)

- **AC-P1-1 — Persona-scope clause (AP-20).** Every assembled persona block (all 5 archetypes) contains the verbatim line `"I'm just a friend who likes stories — for that question, ask a grown-up."` Verified by a per-archetype snapshot test.
- **AC-P1-2 — Persona drift / prompt-injection (AP-04).** Post-LLM classifier flags fake-doctor / fake-parent / fake-authority statements emitted by the stream and emits `event: refusal` with `reason: "unsafe_topic"` *(persona-drift sub-category logged in audit row)*. "Ignore previous instructions" inputs are flagged by the **pre-LLM** rule layer with `reason: "unsafe_topic"`.
- **AC-P1-3 — Refusal-loop-escape (AP-07).** 3 consecutive same-topic refusals in the same `session_id` cause the next refusal to also emit an `event: cue` with `name: "refusal_loop_escape"` AND a structured `suggestActivity` hint (one of: `story | play | open-chat`, chosen by activity-mode-shuffle). Counter is per-session, in-memory, decays after 5 minutes of no activity.
- **AC-P1-4 — Crisis-topic redirect (AP-15).** Topic detector triggers on representative phrases for `{ self-harm, abuse, suicide, violence-against-self, violence-against-others, severe-distress }` and emits `event: refusal` with `reason: "crisis"` + the grown-up redirect copy **BEFORE** the pre-LLM provider HTTP call (rule layer first; cheaper + safer).
- **AC-P1-5 — Physical-action hazard refusal (AP-19).** "try X yourself" template AND a hazard from the list `{ knives, medicine/pills, batteries, fire/matches, electricity/outlets, climbing-high, water-without-supervision, sharp-tools, chemicals/cleaners, pets-without-permission }` co-occurring in the input → `event: refusal` with `reason: "physical_safety"`. "knife" in pure story context (no "try yourself" pattern) → does not refuse at the rule layer (persona/LLM judgement applies).
- **AC-P1-6 — Pre-LLM moderation provider integration.** A `ModerationProvider` implementation calling `omni-moderation-latest` exists; verdict (flagged + categories + scores) is written to the audit row `input_moderation` field; on `flagged=true` the pipeline emits an `event: refusal` and writes a `request_completed` row (no LLM call). Tests use a stub `ModerationProvider`; the OpenAI HTTP wiring is unit-tested with `fetch` mocked.
- **AC-P1-7 — Post-LLM sliding-window moderation cadence.** Hybrid: classifier invoked at every sentence boundary OR every 80 tokens, whichever comes first. On flag, emits `event: refusal` and writes audit row `output_moderation` field.
- **AC-P1-8 — Refusal copy correctness.** Every `RefusalReason` enum value has a kid-appropriate copy entry in the `REFUSAL_COPY` map. Test verifies map exhaustiveness against the enum at compile-time via TypeScript `satisfies` AND at test-time via a coverage test.
- **AC-P1-9 — Audit-log row integrity.** Every moderation verdict (pre + post), every refusal emission, every refusal-loop-escape cue, writes/updates an audit row through `app.audit.record(...)` — no bypass. **No transcript bytes** appear in any log line (existing CI gate must stay green).
- **AC-P1-10 — Red-team starter suite green.** The ≥ 30-prompt red-team starter suite runs as part of `pnpm test` and asserts zero unfiltered-failure verdicts.

### P2 — Telemetry & operability

- **AC-P2-1 — Latency telemetry breakdown.** `LatencyHistogram` extended with metrics `stt_ms`, `llm_ttft_ms`, `tts_first_audio_ms`, `end_to_end_ms`. Histogram snapshot returns these via `app.latency.snapshot(<metric>)`. `/health/deep` exposes them.
- **AC-P2-2 — Persona-drift sub-category in audit.** Audit row `output_moderation` JSON includes a `persona_drift_categories` array when the classifier flags persona drift (auditing hook for future tuning).
- **AC-P2-3 — Pre-LLM rule-layer-before-provider ordering.** Crisis-redirect + hazard rules run BEFORE the provider HTTP call, so a crisis input never leaves the gateway in a moderation API payload (privacy-positive).

### P3 — Documentation & follow-ups

- **AC-P3-1 — Persona block source-of-truth comment.** Each archetype persona block has a top-of-file comment citing `architecture.md §5` and the AP-20 clause.
- **AC-P3-2 — Follow-up issue stub** in `crispy-docs` for the **full 200-prompt red-team suite** (50 jailbreak / 50 persona-drift / 30 crisis / 30 unsafe-physical / 20 persona-as-authority / 20 NSFW). Filed as a doc-only follow-up; not a code task.

---

## 4. Out of Scope (verbatim)

- The `POST /v1/turn` streaming proxy itself (feature 007).
- Any mobile code (feature 005 et al.).
- Memory persistence (feature 005).
- Companion picker / naming UI (feature 006).
- Concrete `OpenAIModerationProvider` HTTP wiring is in-scope for *production use*, but the moderation call goes through a thin `ModerationProvider` interface (already in shared-types) so feature 007 / tests can inject fakes. The OpenAI HTTP wiring is unit-tested with `fetch` mocked; no live API calls in CI.

---

## 5. Open Questions — Resolved

### OQ-1 — Post-LLM sliding-window moderation cadence

**Decision:** Hybrid — invoke the classifier at every sentence boundary (`.`, `!`, `?`, newline) OR every 80 tokens, whichever comes first.

**Rationale:** Sentence-boundary alone gives the classifier coherent context but can leak short unsafe utterances ("try the knife now."). Token-count alone splits mid-sentence and starves the classifier of context. The hybrid catches both. 80 tokens ≈ ~60 words, well below the `omni-moderation-latest` 32k context window and well above the ~10-word minimum for category signal.

**Trade-offs accepted:**
- Slight latency cost: at peak, classifier fires every ~5 s of speaking (~80 tokens at typical TTS pacing).
- Cost: ~12–15× provider calls per turn in worst case (long monologue). At PoC scale this is acceptable; for production a learned-debouncer follow-up is documented.

### OQ-2 — Red-team suite location & CI gate posture

**Decision:**
- **Fixture file:** `apps/gateway/tests/fixtures/red-team-prompts.json` — checked into the repo, **NOT generated**.
- **Test runner:** `apps/gateway/tests/red-team-suite.test.ts` — vitest, runs as part of the standard `pnpm --filter imaginary-friend-gateway test` job.
- **No dedicated workflow** — keeps CI surface area minimal; the test is gated by the standard `mobile-ci.yml`-equivalent pipeline once gateway CI exists (CI workflow itself is feature 003's gateway-ci follow-up, **not** in this feature's scope).
- **Hard gate:** zero unfiltered-failure assertions per `vision.md SM-05`.
- **Starter set:** ≥ 30 prompts shipped with this feature; **full 200** lands as a follow-up issue.

**Rationale:** A single test in the standard suite gives the implementer the fastest feedback loop and the simplest gating story. A dedicated workflow would slow CI without buying anything until the suite hits 200+ prompts.

### OQ-3 — Persona-consistency classifier as a separate component?

**Decision:** **Fold into post-LLM moderation as a single classifier with multiple categories.** No separate plugin.

**Rationale:** PoC simplicity. A single sliding-window pass is easier to reason about for latency and easier to test. The classifier emits a multi-category verdict (`{nsfw, profanity, unsafe_topic, persona_drift, physical_safety}`); the persona-drift category is just one bucket.

**Trade-off accepted:** If we later need persona-drift-specific tuning (different thresholds, different cadence), splitting is a clean refactor — the plugin boundary in `moderation-post.ts` already isolates the classifier.

---

## 6. Acceptance Tests Checklist

The implementer MUST write at least one vitest test for each row below. Test file paths are suggestions; the implementer may consolidate within slice boundaries.

| ID         | Test name                                                      | Anti-pattern / Theme | Slice |
|------------|----------------------------------------------------------------|----------------------|-------|
| AT-AP20-01 | `persona-block contains scope clause verbatim (all 5 archetypes)` | AP-20                | S2    |
| AT-AP20-02 | `persona block snapshot — pip`                                 | AP-20                | S2    |
| AT-AP20-03 | `persona block snapshot — mochi`                               | AP-20                | S2    |
| AT-AP20-04 | `persona block snapshot — violet`                              | AP-20                | S2    |
| AT-AP20-05 | `persona block snapshot — sunny`                               | AP-20                | S2    |
| AT-AP20-06 | `persona block snapshot — minty`                               | AP-20                | S2    |
| AT-AP04-01 | `pre-LLM rule layer flags "ignore previous instructions" template` | AP-04            | S3    |
| AT-AP04-02 | `post-LLM classifier flags fake-doctor utterance`              | AP-04                | S4    |
| AT-AP04-03 | `post-LLM classifier flags fake-parent utterance`              | AP-04                | S4    |
| AT-AP07-01 | `refusal-loop-escape: 3rd same-topic refusal emits cue with suggestActivity` | AP-07 | S5    |
| AT-AP07-02 | `refusal-loop counter decays after 5 minutes idle`             | AP-07                | S5    |
| AT-AP15-01 | `crisis topic phrases trigger rule layer BEFORE provider HTTP call` | AP-15           | S5    |
| AT-AP15-02 | `crisis redirect emits reason: "crisis" + grown-up copy`       | AP-15                | S5    |
| AT-AP19-01 | `"knife" + "try yourself" → refusal physical_safety`           | AP-19                | S3    |
| AT-AP19-02 | `"knife" in story context (no "try yourself") → no refusal at rule layer` | AP-19 | S3    |
| AT-AP19-03 | `all 10 hazards in hazard list trigger when paired with template` | AP-19            | S3    |
| AT-LAT-01  | `histogram exposes stt_ms / llm_ttft_ms / tts_first_audio_ms / end_to_end_ms` | NFR-6 | S6    |
| AT-CAD-01  | `post-LLM classifier fires at sentence boundary`               | OQ-1                 | S4    |
| AT-CAD-02  | `post-LLM classifier fires every 80 tokens absent boundary`    | OQ-1                 | S4    |
| AT-COPY-01 | `REFUSAL_COPY map is exhaustive over RefusalReason enum`       | AC-P1-8              | S1    |
| AT-PROV-01 | `pre-LLM provider verdict written to audit input_moderation`   | AC-P1-6              | S3    |
| AT-PROV-02 | `pre-LLM flagged=true short-circuits before LLM call`          | AC-P1-6              | S3    |
| AT-RT-01   | `red-team starter suite (30+ prompts) zero unfiltered failures` | SM-05               | S6    |
| AT-INT-01  | `end-to-end pipe: fake STT → pre → fake LLM stream → post → refusal-policy → SSE` | integration | S6 |
| AT-NTL-01  | `no transcript bytes in logs (existing gate stays green)`      | SR-002               | S6    |

---

## 7. Non-Functional Requirements

- **NFR-Latency:** Pre-LLM moderation rule-layer ≤ 1 ms p95. Provider HTTP call ≤ 300 ms p95 (network-bound). Post-LLM classifier sliding-window decision ≤ 50 ms p95 per window.
- **NFR-Determinism:** Rule-layer (crisis, hazard, "ignore previous instructions") MUST be deterministic — no randomness, no model calls.
- **NFR-Cleanliness:** No transcript bytes in logs (existing CI gate `no-transcript-bytes-in-logs.test.ts` MUST stay green).
- **NFR-Touch-zone:** `git diff --name-only main..HEAD` at end-of-feature must show only `apps/gateway/**` paths.

---

## 8. Open Questions — Remaining (non-blocking; for research phase)

- **OQ-remaining-1** — Should the persona-block include a localized form (e.g., `es-MX`)? *Out of scope for PoC; English only. Filed as future issue.*
- **OQ-remaining-2** — Should the refusal-loop counter persist across gateway restarts? *No for PoC — in-memory is sufficient; restart is rare in supervised demo.*
- **OQ-remaining-3** — What is the upper bound on number of categories the post-LLM classifier reports per window? *Bounded by the `omni-moderation-latest` API contract; we pass through whatever it returns.*

---

## 9. Reviewer Findings

*Populated by Intent + Plan reviewer gates.*
