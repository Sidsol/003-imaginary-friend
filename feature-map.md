# Feature Map: Imaginary Friend

<!-- CRISPY Project Phase: STRUCTURE → produces feature-map.md -->
<!-- Decomposes the project into FEATURES. Each feature is the unit a feature-level CRISPY run consumes. -->

**Created:** 2026-05-10
**Project:** Imaginary Friend
**Sources:** vision.md, domain-research.md, architecture.md, scaffold-report.md

---

## Feature Decomposition Rules

- Each feature is INDEPENDENTLY DELIVERABLE end-to-end.
- Features are sized to fit within a feature-level CRISPY run (3–8 vertical slices each).
- Estimated slice count per feature MUST appear in the table.
- If a feature's estimate exceeds **10 slices**, AUTO-SPLIT into sibling features (e.g., `voice-loop-mobile-client` + `voice-loop-gateway-streaming`) and record both rows here.
- Project-size cap: none. Surface complexity warnings but do not block.
- Per `vision.md §9` and `architecture.md §8`, no Parent app, no Teacher app, no web platform, no on-device LLM, no offline mode, no PII-collection, no public-prod features appear in this map.

---

## Features Overview

| ID  | Feature                                     | Theme (vision §4)   | Est. slices | Depends on              | Parallelizable | Priority |
|-----|---------------------------------------------|---------------------|-------------|-------------------------|----------------|----------|
| 001 | shared-types-schemas-and-providers          | TH-01, TH-02, TH-06, TH-07 | 4    | []                      | true           | P1       |
| 002 | mobile-foundation-and-design-system         | TH-08, TH-01        | 7           | [001]                   | true           | P1       |
| 003 | gateway-foundation-and-auth                 | TH-06               | 6           | [001]                   | true           | P1       |
| 004 | gateway-kid-safe-sandwich                   | TH-06               | 6           | [001, 003]              | true           | P1       |
| 005 | durable-kid-safe-memory                     | TH-01, TH-06        | 5           | [001, 002]              | true           | P1       |
| 006 | companion-pick-and-naming                   | TH-01               | 5           | [002, 005]              | true           | P1       |
| 007 | voice-loop-gateway-streaming                | TH-02               | 5           | [001, 004]              | true           | P1       |
| 008 | voice-loop-mobile-client                    | TH-02               | 5           | [002, 006]              | true           | P1       |
| 009 | animation-cue-protocol-and-runtime          | TH-07               | 5           | [001, 007, 008]         | false          | P1       |
| 010 | activity-modes-skeleton                     | TH-03               | 6           | [007, 008, 009]         | false          | P1       |
| 011 | adaptive-content-reading-and-math           | TH-04               | 7           | [004, 010]              | true           | P1       |
| 012 | multimodal-camera-exploration               | TH-05               | 5           | [004, 008, 010]         | true           | P1       |

`Depends on` lists feature IDs from this same table. `Parallelizable: true` is a hint for autopilot fan-out — `crispy-project` decides waves at runtime from the dependency graph (see §Dependency Waves below).

---

## Feature Dependency Graph (Machine-Readable)

```yaml
features:
  - id: 001
    name: shared-types-schemas-and-providers
    folder: features/001-shared-types-schemas-and-providers
    theme: TH-01,TH-02,TH-06,TH-07
    priority: P1
    estimated_slices: 4
    depends_on: []
    parallelizable: true
    auto_split_from: null
  - id: 002
    name: mobile-foundation-and-design-system
    folder: features/002-mobile-foundation-and-design-system
    theme: TH-08,TH-01
    priority: P1
    estimated_slices: 7
    depends_on: [001]
    parallelizable: true
    auto_split_from: null
  - id: 003
    name: gateway-foundation-and-auth
    folder: features/003-gateway-foundation-and-auth
    theme: TH-06
    priority: P1
    estimated_slices: 6
    depends_on: [001]
    parallelizable: true
    auto_split_from: kid-safe-gateway-core
  - id: 004
    name: gateway-kid-safe-sandwich
    folder: features/004-gateway-kid-safe-sandwich
    theme: TH-06
    priority: P1
    estimated_slices: 6
    depends_on: [001, 003]
    parallelizable: true
    auto_split_from: kid-safe-gateway-core
  - id: 005
    name: durable-kid-safe-memory
    folder: features/005-durable-kid-safe-memory
    theme: TH-01,TH-06
    priority: P1
    estimated_slices: 5
    depends_on: [001, 002]
    parallelizable: true
    auto_split_from: null
  - id: 006
    name: companion-pick-and-naming
    folder: features/006-companion-pick-and-naming
    theme: TH-01
    priority: P1
    estimated_slices: 5
    depends_on: [002, 005]
    parallelizable: true
    auto_split_from: null
  - id: 007
    name: voice-loop-gateway-streaming
    folder: features/007-voice-loop-gateway-streaming
    theme: TH-02
    priority: P1
    estimated_slices: 5
    depends_on: [001, 004]
    parallelizable: true
    auto_split_from: voice-loop-streaming-pipeline
  - id: 008
    name: voice-loop-mobile-client
    folder: features/008-voice-loop-mobile-client
    theme: TH-02
    priority: P1
    estimated_slices: 5
    depends_on: [002, 006]
    parallelizable: true
    auto_split_from: voice-loop-streaming-pipeline
  - id: 009
    name: animation-cue-protocol-and-runtime
    folder: features/009-animation-cue-protocol-and-runtime
    theme: TH-07
    priority: P1
    estimated_slices: 5
    depends_on: [001, 007, 008]
    parallelizable: false
    auto_split_from: null
  - id: 010
    name: activity-modes-skeleton
    folder: features/010-activity-modes-skeleton
    theme: TH-03
    priority: P1
    estimated_slices: 6
    depends_on: [007, 008, 009]
    parallelizable: false
    auto_split_from: null
  - id: 011
    name: adaptive-content-reading-and-math
    folder: features/011-adaptive-content-reading-and-math
    theme: TH-04
    priority: P1
    estimated_slices: 7
    depends_on: [004, 010]
    parallelizable: true
    auto_split_from: null
  - id: 012
    name: multimodal-camera-exploration
    folder: features/012-multimodal-camera-exploration
    theme: TH-05
    priority: P1
    estimated_slices: 5
    depends_on: [004, 008, 010]
    parallelizable: true
    auto_split_from: null
```

Every feature in the overview table appears here exactly once. Auto-split parents are named in `auto_split_from`; their children appear as separate rows.

### Dependency Waves (informative — orchestrator-derived from the graph above)

| Wave | Features (id · name)                                                                                            | Why this wave                                                            |
|------|------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|
| W0   | 001 shared-types-schemas-and-providers                                                                            | Leaf; everything imports from `imaginary-friend-shared-types`.            |
| W1   | 002 mobile-foundation-and-design-system · 003 gateway-foundation-and-auth                                          | Both only depend on W0; different workspaces → parallel-safe.             |
| W2   | 004 gateway-kid-safe-sandwich · 005 durable-kid-safe-memory                                                        | 004 needs 003; 005 needs 002; mobile and gateway → parallel-safe.         |
| W3   | 006 companion-pick-and-naming · 007 voice-loop-gateway-streaming                                                   | 006 needs 002+005; 007 needs 004; different workspaces → parallel-safe.   |
| W4   | 008 voice-loop-mobile-client                                                                                       | Needs 002+006 (chosen companion required to talk to).                     |
| W5   | 009 animation-cue-protocol-and-runtime                                                                             | Needs both 007 and 008 (cues piggyback on the SSE multiplex).             |
| W6   | 010 activity-modes-skeleton                                                                                        | Needs 007+008+009 (per-mode prompt block + cued UI).                      |
| W7   | 011 adaptive-content-reading-and-math · 012 multimodal-camera-exploration                                          | Both need 010 + 004; touch different code paths → parallel-safe.          |

The wave table is informative. `crispy-project` (chain: true) re-derives waves from the `features:` block at runtime.

---

## Per-Feature Briefs

<!-- 1 paragraph per feature: enough for the feature-level Clarify phase to start with context, NOT a full spec. -->

### 001 · shared-types-schemas-and-providers

- **Goal:** Stand up the `imaginary-friend-shared-types` package (workspace `packages/shared-types`) so every downstream feature imports a single canonical type/schema source. Produce zod schemas for `KidSafeRequest`, `KidSafeResponse` (the SSE event union: `token` / `cue` / `refusal` / `error`), `MemoryRecord`, `Companion`, `ChildProfile`, `MemorySnippet`, `AnimationCue`, and the `RefusalReason` enum; produce TypeScript interfaces for `LLMProvider`, `STTProvider`, `TTSProvider`, `VisionProvider`, and `ModerationProvider`. Concrete `OpenAI*Provider` implementations live in the gateway feature — this feature only owns the interfaces.
- **Architecture sections relevant:** §3 *Tech Stack* (Validation, Provider abstraction rows); §4 *Repositories* (`imaginary-friend-shared-types` row); §5 *Request envelope (POST /v1/turn)*, §5 *Animation cue protocol*; §6.1 *Mobile durable memory*.
- **Key user stories from vision:** Foundational — supports TH-01 (memory shapes), TH-02 (turn envelope), TH-06 (refusal taxonomy), TH-07 (cue schema).
- **Open questions for feature-level Clarify:** Should `RefusalReason` and refusal-copy strings be co-located, or split (enum here, copy in gateway)? What is the exported surface — barrel `index.ts` or per-domain entry points?

### 002 · mobile-foundation-and-design-system

- **Goal:** Build the walking-skeleton client: pnpm/Turborepo wiring tuned for `apps/mobile`, the `@shopify/restyle` theme + tokens (companion palette, activity tints, surface tokens), Nunito 400/600/700/800/900 via `@expo-google-fonts/nunito`, multi-stop `expo-linear-gradient` background, frosted-glass card primitive via `expo-blur`, the 5 companion SVG components (Pip / Mochi / Violet / Sunny / Minty) via `react-native-svg`, `expo-router` skeleton with two stub screens (home + a debug "design-system gallery"), an idle-float Reanimated 4 worklet smoke test on a companion (closes architecture **OQ-09**: validate Reanimated v4 worklet API), and a CI baseline (typecheck + lint + Jest smoke) under Turborepo's affected-graph.
- **Architecture sections relevant:** §3 (Mobile framework, Mobile theming, Build / package, Test framework, *Expo SDK alignment note*); §4 (`imaginary-friend-mobile` row); §7 (Accessibility — color contrast, reduced motion, Dynamic Type); §9 AP-12 Analytics SDK leakage to third parties; scaffold-report F-1 (SDK 54 drift acknowledgement).
- **Key user stories from vision:** TH-08 (cross-platform shell + design system, faithful Nunito + gradient + frosted-glass + 5 SVG companions + activity palette); TH-01 (companion identity foundations — the SVG components are shipped here, picker UX is later).
- **Open questions for feature-level Clarify:** Tablet layout strategy (`vision.md Q-07`) — scaled-up phone, two-pane, or distinct tablet pass? Reanimated 4 idle-motion token defaults (3.2s float, 1.6s ripple, 2.4s pulse) — verify timing reads as "alive" on iOS+Android. Captions-overlay component scope (lives here or in voice-loop?).
  - CI dep-allowlist check (per AP-12): zero third-party analytics SDKs in the dependency graph; Turborepo build step must fail if Mixpanel / Amplitude / Firebase Analytics / Segment / PostHog / Heap / Sentry-analytics-mode appears as a direct or transitive runtime dep on `apps/mobile`.

### 003 · gateway-foundation-and-auth

- **Goal:** Stand up the Fastify gateway shell at `apps/gateway`: server bootstrap (Node 22 LTS, Fastify ^5, `tsup` build, vitest + supertest), `fastify-sse-v2` (note: unscoped name per scaffold-report **F-2** resolution) registration, `@fastify/rate-limit` plugin with the §7 budgets (per `session_id` 60/min · 200/hr · 1000/session, per `bearer` 500/day · 5000/30d, per `ip` 30/min) returning HTTP 429 `{refusal_reason: "rate_limit", retry_after_seconds}`, `POST /v1/session/start` + `POST /v1/session/refresh` endpoints minting HMAC-SHA-256 ephemeral tokens over `{bearer_hash, session_id, server_time, nonce}` with 30-min TTL, in-memory nonce bloom-filter for ≤ 10-minute replay protection, audit-log writer to `better-sqlite3` with daily rotation (no transcript bodies in production-PoC), and `pino` JSON logging with request-id correlation and latency histograms. **Auto-split sibling** of 004 — this feature owns transport + auth + audit-log infrastructure but explicitly NOT the moderation sandwich.
- **Architecture sections relevant:** §3 (Backend framework, Auth, Logging rows); §4 (`imaginary-friend-gateway` row); §5 (boundary table — Audit log, Latency instrumentation rows); §7 (*Rate limiting*, *Per-session ephemeral token*, *Configuration / secrets*, *Bearer extractability — residual risk*); §6.2 (Audit log schema); §9 AP-12 Analytics SDK leakage to third parties; scaffold-report F-2 (SSE plugin name resolution).
- **Key user stories from vision:** TH-06 (kid-safe LLM envelope — gateway is its physical embodiment per `domain-research.md §4 Reference A`).
- **Open questions for feature-level Clarify:** Where does the `GATEWAY_TOKEN_HMAC_SECRET` rotation policy live — runbook-only, or codify? Audit-log rotation under 30-day retention — file-per-day or single rolling DB with `DELETE WHERE ts < now()-30d`? `/health` endpoint contract (Fly health-check shape vs. internal diagnostics).

### 004 · gateway-kid-safe-sandwich

- **Goal:** Implement the kid-safe sandwich on top of feature 003: the system-prompt assembler that composes persona-block (per chosen companion archetype, including an explicit persona-scope clause (per AP-20: "I'm just a friend who likes stories — for that question, ask a grown-up")) + activity-mode-block (story / math / learning / play / open-chat) + memory-block (read from `KidSafeRequest.memory_envelope`) + refusal-taxonomy-block; pre-LLM moderation via `omni-moderation-latest` with the verdict written to the §6.2 audit-log row; post-LLM sliding-window moderation on streamed tokens; physical-action hazard refusal (per AP-19: "try X yourself" template intersected with a hazard list — knives, medicine, batteries, etc.); the refusal-loop-escape rule (3 consecutive same-topic refusals → `refusal_loop_escape` cue + activity-mode-shuffle hint); the redirect-to-grown-up branch for crisis topics per AP-15 Crisis topic without escalation path; the `RefusalReason` enum mapping to kid-redirect copy; and latency telemetry breakdown (`stt`, `llm_ttft`, `tts_first_audio`, `end_to_end`) joining the existing `pino` histograms. **Auto-split sibling** of 003. Does NOT implement the streaming proxy itself (that is feature 007) — this feature owns the *content/policy* layer.
- **Architecture sections relevant:** §5 *Streaming voice-loop pipeline*, *Request envelope*, *Responsibilities by boundary* (System-prompt assembly, Pre-LLM moderation, Post-LLM moderation, Refusal taxonomy rows); §7 *Error handling* (refusal-loop escape, crisis-topic redirect); §9 anti-patterns AP-04 (persona drift / prompt-injection), AP-07 Content-moderation false positives → refusal-loop trust break, AP-15 Crisis topic without escalation path, AP-19 Unsafe physical-action prompts, AP-20 Persona-as-authority misuse; §3 (Moderation row).
- **Key user stories from vision:** TH-06 (always-on kid-safe layer — system prompt + profanity/NSFW filter + refusal of unsafe topics + child-safe memory scoping); supports `vision.md SM-05` (zero unfiltered red-team failures).
- **Open questions for feature-level Clarify:** Sliding-window post-LLM moderation cadence — every N tokens, every sentence boundary, or both? Where does the curated 200-prompt red-team suite live and how does it gate CI (vitest job vs. dedicated workflow)? Persona-consistency classifier (AP-04 mitigation) — first-class component now or fold into post-LLM moderation as a single classifier with multiple categories?

### 005 · durable-kid-safe-memory

- **Goal:** Per-device `expo-sqlite` (WAL-mode) store for `Companion`, `ChildProfile`, and `MemorySnippet` records per §6.1; the PII redactor (regex pass for street-address-shaped tokens, last-name-after-honorifics, email, phone, age-with-year) running BOTH at write-site AND immediately before envelope-send (per §5 *Request envelope* pre-send guarantee — write-time redaction alone is insufficient because the redactor rule set is hot-fixable); kind-scoped retention (`preference` long, `fact` session-only, `story-state` activity-scoped); the `memory_envelope` builder that produces the request-envelope payload with the §5 size cap (≤ 64 entries OR ≤ 32 KB serialised) and the deterministic 413-on-overflow trim policy (oldest `kind=fact` first, then `story-state`, never `kind=preference`); a `prune_memory` cue handler that re-trims after a 413; a dev-mode factory-reset delete control (per §9 AP-22 + scaffold-report F-3 residual — supervised-demo posture is the compensating control for no end-user delete UI in MVP).
- **Architecture sections relevant:** §6.1 *Mobile — Durable Kid-Safe Memory*; §5 *Request envelope (POST /v1/turn)* (size cap + 413 contract + PII redaction guarantee); §7 *Voice-data minimisation & retention*; §9 AP-01 (parasocial-attachment compensating controls), AP-22 (right-to-be-forgotten); §3 (Database, Validation rows).
- **Key user stories from vision:** TH-01 (durable kid-safe memory — companion name, child name, birthday day/month, favorite color/toy, interests); TH-06 (kid-safe scoping of any memory writes; PII redaction is the realisation of `vision.md A-03` strengthened voice-data-minimisation policy).
- **Open questions for feature-level Clarify:** Migration story when the redactor rule set bumps — re-run redaction over existing rows, or accept staleness because send-site redaction covers it? Storage-location confirmation (`vision.md Q-05` — per-device-local resolved; codify in feature spec)? `kind=fact` session expiry — wall-clock TTL, app-lifecycle hook, or both?
  - OQ-04 per-device-local memory vs. future Parent-app hand-off seam (per `architecture.md §10`): the §6.1 schema must stay export-friendly (UUID v7 ids, no opaque blobs, no opaque vector embeddings). Phase-4 review of this feature MUST verify export-friendliness as a feature-level review criterion.

### 006 · companion-pick-and-naming

- **Goal:** First-launch companion picker (the 5 SVG components from feature 002 rendered in a carousel + selectable affordances); "give your friend a name" voice + text capture (voice path requires feature 008 — but the text path is implementable now); minor color/accessory tweaks UI bound to `Companion.accent_overrides`; persistence to feature 005's durable memory; happy-path screen flow gated by `vision.md SM-01` ≥ 80% naming-completion target.
- **Architecture sections relevant:** §6.1 *Companion* record schema (`archetype`, `display_name`, `accent_overrides`); §3 (Mobile theming — Restyle theme + SVG companions); §5 boundary table (Durable kid-safe memory row, client-side ownership).
- **Key user stories from vision:** TH-01 (companion identity: child picks one of the five pre-made characters, names it, applies minor color/accessory tweaks).
- **Open questions for feature-level Clarify:** Voice naming UX — does this feature stub voice and rely on 008, or do a thin push-to-talk → STT-only call to the gateway? Accessory-tweak surface — fixed list of allowed overrides (eye color / cheek-blush hue / accessory like hat-or-bow) vs. open color picker? Naming validation rules (length, profanity filter, "let's pick a different name" fallback copy per AP-07 refusal-loop trust break).

### 007 · voice-loop-gateway-streaming

- **Goal:** Implement the streaming proxy on the gateway: `POST /v1/turn` accepts the `KidSafeRequest` envelope (multipart streaming upload with `audio_chunk` + `memory_envelope`); chunked audio is forwarded to `gpt-4o-transcribe` (streaming STT, with `whisper-1` batch fallback); transcribed text flows through the feature-004 sandwich into `gpt-5` streaming with tool-calling enabled; streamed tokens demux into SSE `event: token` and `event: cue` events (cue demux from `tool_calls` — but cue *runtime* lives in feature 009); refusal verdict emits `event: refusal`; errors emit `event: error`; streaming `tts-1-hd` voice `nova` first-byte chunks ship back as `audio/mpeg`; full latency instrumentation against `vision.md SM-04` (< 3 s p50) + the internal ≤ 1.2 s p50 goal per `domain-research.md §1`. **Auto-split sibling** of 008.
- **Architecture sections relevant:** §5 *Streaming voice-loop pipeline* (mermaid), *Request envelope*, *Responsibilities by boundary* (Streaming, OpenAI-API ownership, Latency-instrumentation rows); §3 (Backend framework, LLM/STT/TTS provider rows, Logging row); §1 (latency budgets); §9 AP-08 (latency-induced disengagement), AP-09 Speech-recognition bias on child voices.
- **Key user stories from vision:** TH-02 (voice-first conversation loop — STT → LLM → TTS round-trip primary modality); `vision.md SM-04` (< 3 s p50 latency).
- **Open questions for feature-level Clarify:** Multipart streaming upload framing (raw-multipart vs. Fastify `@fastify/multipart`) and back-pressure model on slow Wi-Fi (operational concern only — back-pressure is not a §9 anti-pattern). SSE keep-alive heartbeat interval (Fly.io edge-proxy idle timeouts). Cue ordering guarantee — strictly in-band with token stream, or out-of-order tolerable (impacts client-side dispatch timing)?
  - OQ-01 gateway-vs-Realtime-API revisit trigger (per `architecture.md §10`): the p50 latency measured here is the input. If sustained p50 > 1.5 s across a demo-day red-team suite AND red-team pass-rate stays at SM-05's 0-failures, escalate to the orchestrator for the Option A → hybrid-Realtime decision.
  - OQ-02 child-tuned ASR comparison benchmark (per `architecture.md §10`): commission the 4-week WER benchmark of `gpt-4o-transcribe` vs. Speechmatics vs. Soapbox/SoundHound on ages 4–7 and 8–10 here; output is a WER-by-age-band report consumed by feature-level Clarify for any final model swap. MUST NOT block scaffold or this feature's slice 1.

### 008 · voice-loop-mobile-client

- **Goal:** Mic capture (PCM 16 kHz via Expo Audio); on-device VAD + end-of-utterance detection; push-to-talk affordance (per `domain-research.md §2` recommendation for ages 4–7); chunked multipart upload to the gateway `/v1/turn` endpoint composed from feature 005's `memory_envelope` builder; SSE consumer that routes `event: token` to the caption overlay (opt-in toggle in dev settings, ≥ 7:1 AAA contrast on `--color-ink` / `--color-surface-strong` per §7 *Accessibility*), `event: refusal` to the kid-redirect renderer, `event: error` to the kid-friendly fallback ("Hmm, my ears didn't catch that — try again?"); voice-aura UI states (listening / thinking / speaking) bound to design-system motion tokens via Reanimated 4; barge-in (tap to interrupt TTS playback, gracefully abort, re-enter listen state); end-to-end client-side latency spans correlated with the gateway request-id. **Auto-split sibling** of 007.
- **Architecture sections relevant:** §5 *Streaming voice-loop pipeline* mobile-side, *Responsibilities by boundary* (Voice-loop UI, Mic capture / VAD, TTS playback rows); §3 (Mobile theming — Reanimated row, State row); §7 *Accessibility* (captions, reduced-motion), *Error handling* (kid-friendly fallback copy); §9 AP-05 (voice-spoofing — locked persona-voice already enforced by feature 007).
- **Key user stories from vision:** TH-02 (voice-first conversation loop; voice-aura listening/thinking/speaking states with ripple, pulse, and gradient-tint shifts).
- **Open questions for feature-level Clarify:** VAD strategy — Expo-Audio threshold vs. an in-process tiny VAD model — domain-research §2 notes children's long mid-sentence pauses (EoU detection is harder). Push-to-talk gesture (hold-to-talk vs. tap-and-tap-again) per child UX research. Barge-in implementation when TTS audio is already mid-playback (cancel SSE vs. fade-out player).

### 009 · animation-cue-protocol-and-runtime

- **Goal:** Wire the `AnimationCue` zod schema (from feature 001) end-to-end: register the `play_cue` tool on every `gpt-5` LLM call (gateway side — extends feature 007); gateway-side validation (drop + audit-log + continue token stream on parse failure; preserve unknown-enum forward-compat by emitting the SSE event with the unknown name so the client can silently no-op; partial-cue buffering with end-of-stream → parse-failure branch; refusal-with-cue allowance); mobile dispatcher (extends feature 008) that routes `event: cue` to a Reanimated 4 worklet bank (float / pop / wave / slide / ripple / pulse / shimmer) per the design-system motion tokens; idle-motion loops on the companion when no cue is active; reduced-motion honoring per §7 *Accessibility* (50% amplitude envelope, never fully disabled). Closes architecture **F-M-03** (parse-failure / malformed-tool-call / unknown-enum / partial-cue / cue-only-refusal / stream-teardown) end-to-end.
- **Architecture sections relevant:** §5 *Animation cue protocol (concrete)* with the full F-M-03 *Validation, parse-failure, and forward-compat behaviour* block; §3 (Animation cue protocol row, Mobile theming — Reanimated row); §7 *Accessibility* (reduced-motion); §9 AP-04 (persona drift — cues must not be persona-breaking).
- **Key user stories from vision:** TH-07 (LLM-triggered animation cues per design-system motion tokens — float / pop / wave / slide / ripple / pulse / shimmer; idle-float and drop-shadow-hue matching the chosen companion).
- **Open questions for feature-level Clarify:** Cue intensity-to-amplitude mapping for Reanimated 4 spring/timing configs. Cue queueing policy when cues arrive faster than the runtime can play them (drop, queue with budget, coalesce same-name). Whether `delay_ms` is gateway-time or client-time (clock-skew implication).

### 010 · activity-modes-skeleton

- **Goal:** UI shells for Story Time (purple `--activity-story-color`), Math Time (blue), Learning Time (green), and Play Time (orange) with their frosted-glass card layouts; per-mode system-prompt block plumbed through feature 004's assembler (`activity_mode` field on `KidSafeRequest` already drives the block selection); a minimum-viable round-trip per mode (one canonical interaction each — e.g., Story = "tell me a 3-page story about X"; Math = "let's do 3 sums"; Learning = "why is the sky blue?"; Play = "let's play I-Spy"); mode-entry tracking against `vision.md SM-03` (≥ 60% sessions entering ≥ 1 activity mode); navigation skeleton (expo-router routes layered over feature 002's stubs); animation-cue tints + per-mode aura colors (extends feature 009).
- **Architecture sections relevant:** §3 (Mobile theming — activity palette, Backend framework — system-prompt assembler in feature 004); §5 (`KidSafeRequest.activity_mode` enum: `story` / `math` / `learning` / `play` / `open-chat`); §9 AP-03 (hallucination guards — Learning Time inherits AP-03 mitigations from feature 011); §7 *Accessibility*.
- **Key user stories from vision:** TH-03 (structured activity modes — Story / Math / Learning / Play; each with own UI tint and frosted-glass card layout).
- **Open questions for feature-level Clarify:** Mode-entry analytics in absence of a third-party SDK — `pino`-side audit-log row + manual local counter per `vision.md SM-03`? Tab-bar vs. carousel vs. radial-picker for mode selection (tablet layout `vision.md Q-07` interaction). Cross-mode memory continuity (a `MemorySnippet` written during Story Time visible in Math Time — yes, but `kind=story-state` is activity-scoped, codify the scoping rules).

### 011 · adaptive-content-reading-and-math

- **Goal:** Adaptive reading-difficulty stepper (per-session and cross-session via feature 005 memory snippets of `kind=preference` storing "current reading level"); scaled-math practice difficulty stepper (counting → single-digit add → 2-digit add → simple subtraction → simple multiplication, gated by success rate); age-appropriate "why" Q&A grounding for Learning Time, with the **AP-03 hallucination guard** producing a "let me check / let's ask a grown-up" deferral for medical / legal / scientific edges (RAG against a curated corpus is `vision.md §9` out-of-scope — this feature flags-and-defers rather than ground-and-answer); content-difficulty signals flowing through feature 004's system-prompt assembler.
  - Runtime data contract: feature 011 reads and writes `MemorySnippet.content` records of `kind=preference` (e.g., "current reading level: 1st-grade fluent", "current math level: addition within 20"). The `MemorySnippet` schema and PII-redactor are owned by feature 005 and reach feature 011 via the transitive dependency chain 011 → 010 → 008 → 006 → 005; no direct `depends_on` edge is added (the chain is sufficient for build/wave ordering, but the runtime contract is documented explicitly here).
- **Architecture sections relevant:** §3 (LLM provider row — `gpt-5` for reasoning + `gpt-5-mini` fallback for low-stakes side calls); §6.1 (`MemorySnippet kind=preference`); §9 AP-03 (hallucination-as-fact mitigations), AP-20 Persona-as-authority misuse; §7 *Error handling* (refusal-loop, crisis-topic redirect); `domain-research.md §7 *Hallucination presented as fact*`.
- **Key user stories from vision:** TH-04 (adaptive early-learning content — adaptive reading, scaled math, age-appropriate "why" Q&A; per-session and cross-session adaptation via durable memory; full personality evolution is post-MVP).
- **Open questions for feature-level Clarify:** Difficulty-stepper transition rules — N consecutive successes step up, M failures step down? Reading-level rubric — Lexile, Fountas & Pinnell, age-coarse, or LLM self-assessed? Whitelist of "groundable" Learning-Time subjects vs. blanket deferral on medical/legal/scientific — where exactly is the line drawn?
  - Persona-scope enforcement on medical / behavioural / disciplinary "why" questions surfaced during Learning Time — defer to feature 004's refusal taxonomy + AP-20 persona-scope clause; verify the redirect copy is age-appropriate for 4–10.

### 012 · multimodal-camera-exploration

- **Goal:** `expo-camera` capture (single-frame, JPEG quality 0.7, base64-encoded); a "tap-to-snap with explicit child action" interaction model gated behind a companion prompt ("show me what you have") — **resolves `vision.md Q-04` / architecture OQ-03 toward the consent-style interaction model** (companion-initiated invitation, not always-on tap-to-snap); gateway forwards the image to the same `gpt-5` endpoint via `image_url` input (single model, single SDK call per §3 *Vision*); post-LLM moderation per AP-14 against weapons / medications / strangers' faces / brand logos / IP; refusal-and-redirect copy when unsafe ("let's look at something else!"); never persists frames on either side (per §6.3 in-flight buffer rule).
- **Architecture sections relevant:** §3 (Vision row — `gpt-5` multimodal via `image_url`); §5 boundary table (Camera capture / framing row — mobile owns capture, gateway forwards bytes to OpenAI without persistence); §6.3 *In-flight buffers (no store)*; §9 AP-14 (multimodal-camera ungrounded refusal taxonomy — weapons / meds / strangers / brand IP); §7 *Voice-data minimisation* (no frame persistence parallels no transcript persistence).
- **Key user stories from vision:** TH-05 (multimodal exploration / camera — child shows real-world objects; companion identifies and discusses; cloud GPT-5 multimodal vision; no on-device CV).
- **Open questions for feature-level Clarify:** Camera permission UX — request at first camera-mode entry vs. up-front in onboarding? Companion-prompt copy variants (Story-mode "show me your favorite toy" vs. Learning-mode "show me a leaf") — fixed strings or LLM-generated? Latency target for camera turns (vision calls are slower than text-only) — relax `vision.md SM-04` for vision turns or hold the line?

---

## Auto-Split Log

<!-- One entry per feature created via the >10-slice auto-split heuristic. -->

| Original (logical) feature      | Split into                                                                                                            | Reason                                                                                                                                                                                                                                                                                       |
|----------------------------------|------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `kid-safe-gateway-core`          | `gateway-foundation-and-auth` (003) + `gateway-kid-safe-sandwich` (004)                                                | Combined estimate was 11–12 slices (Fastify shell + SSE + rate-limit + ephemeral-token + audit-log + system-prompt assembler + pre-LLM moderation + post-LLM sliding-window + refusal-taxonomy + refusal-loop escape + crisis-topic redirect + latency telemetry). Split cleaves transport/auth from policy/content. Per-feature briefs make the seam explicit. |
| `voice-loop-streaming-pipeline`  | `voice-loop-gateway-streaming` (007) + `voice-loop-mobile-client` (008)                                                | Pre-emptive split. Combined estimate was ~9 slices but the work naturally cleaves by workspace boundary (gateway streaming proxy + STT/LLM/TTS streaming vs. mobile mic + VAD + push-to-talk + voice-aura + SSE consumer + barge-in + captions). Splitting unlocks W3 parallelism and reduces blast-radius if either half slips. |

---

## Risk & Complexity Notes

- **Total feature count:** **12**. Under the 15-feature soft warning threshold — no complexity warning surfaced.
- **Auto-split count:** **4** features (003, 004, 007, 008) derived from **2** parent logical features via the >10-slice (and pre-emptive workspace-boundary) heuristics. See the Auto-Split Log.
- **Parallelizable feature count:** **10** of **12** features are marked `parallelizable: true`. The 2 features marked `false` are 009 (animation-cue runtime — single fan-in point from voice-loop pair) and 010 (activity modes — single fan-in point from 007/008/009). Both lie on the critical path; they are not parallelization wins in any wave.
- **Walking-skeleton candidate:** **002 `mobile-foundation-and-design-system`** is the primary walking-skeleton — it is the smallest end-to-end vertical that proves Expo SDK 54 + Reanimated 4 worklet API (closing OQ-09 — `architecture.md §3` *Expo SDK alignment note* + scaffold-report F-1) + Restyle theme + Nunito + gradient + frosted-glass + 5 SVG companions + expo-router + CI baseline on real devices. Pair it with **003 `gateway-foundation-and-auth`** for the smallest *cross-tier* walking-skeleton — once both are green, every downstream feature has known-working transport + design-system primitives to build on. W1 is therefore the load-bearing wave for confidence in the architecture.
- **Highest-complexity features (by estimate × novelty):**
  - **004 `gateway-kid-safe-sandwich`** — the kid-safe envelope is `vision.md TH-06` and the `vision.md SM-05` 0-failure red-team-pass-rate hinges on it. Pre-LLM + post-LLM sliding-window + refusal-taxonomy + refusal-loop-escape + crisis-topic redirect is dense; the feature-level CRISPY run should expect more than 6 slices if classifier tuning surprises.
  - **007 `voice-loop-gateway-streaming`** + **008 `voice-loop-mobile-client`** — the latency budget (`vision.md SM-04` < 3 s p50 + internal ≤ 1.2 s p50 per `domain-research.md §1`) is achievable only if streaming first-byte holds end-to-end. Children's-voice WER gap (2–4× on ages 5–7 per `domain-research.md §7`) is a per-feature risk for 008.
  - **011 `adaptive-content-reading-and-math`** — AP-03 hallucination guards intersect with TH-04 adaptive difficulty in a way that is hard to test deterministically; expect feature-level Clarify to surface curated whitelists.
- **Cross-feature integration risks:**
  - **`memory_envelope` contract** — defined in feature 001, consumed by feature 004 (read), produced by feature 005 (write). A schema bump after 004 ships but before 005 ships will break the round-trip; mitigate by pinning shared-types as a workspace-protocol dep and forcing a single PR for any envelope-shape change.
  - **SSE event union (`token` / `cue` / `refusal` / `error`)** — produced by 004 and 007 (gateway), consumed by 008 and 009 (mobile). The cue-only-refusal allowance and unknown-enum forward-compat (per architecture F-M-03) only work if both sides honour the schema strictly. Feature 009 should add a contract test against the shared-types schema.
  - **Rate-limiter ↔ ephemeral-token coupling** — feature 003 voids the ephemeral token on HTTP 429. Feature 008's SSE consumer must re-mint via `/v1/session/start` and resume; the feature-level Plan for 008 should explicitly cover the 429-recovery flow.
  - **Reanimated 4 / Expo Router 6 drift from architecture §3 informative pins** — scaffold-report F-1 documents the SDK 54 drift. Features 002, 008, and 009 all touch Reanimated; the feature-level Research phase for 002 should re-validate motion tokens against v4 worklet API and update the architecture's informative pins to match scaffolded reality.
- **Out-of-scope discovery during decomposition:** None. The decomposition deliberately omits Parent app, Teacher app, web, on-device LLM, offline mode, account creation, PII collection, public-prod environment, cross-child profile management, bespoke child-drawn SVG companions, streaks / variable-reward chests / push-notification re-engagement, and exported analytics — all per `vision.md §9`.
- **Soft warning thresholds tripped:** none (12 features < 15-feature soft threshold).

---

## Reviewer Findings

<!-- Populated by orchestrator from spec-review + code-review at the feature-map gate. -->
<!-- Populated 2026-05-10 by `feature-map-review-finalizer` (fallback for the spec-review + code-review pair); see review-gates.yaml. -->

**Reviewer:** `feature-map-review-finalizer` (fallback for `spec-review` + `code-review` pair). The runtime `read_agent` tool is not exposed in this environment, so two independent reviewers cannot have their structured findings merged by the orchestrator. This single-pass review covers both spec-review (semantic alignment vs. `vision.md`, `domain-research.md`, `architecture.md`) and code-review (technical quality / consistency / scaffold readiness / inheritance correctness) concerns. The `SUBAGENTS.md §10` reviewer-independence invariant is documented as relaxed for this gate — same caveat applied at the architecture gate (see `review-gates.yaml gates.architecture.notes`).

**Counts:** 0 high · 4 medium · 4 low. **Gate verdict:** `passed` (zero open high findings).

> **Post-patch status (2026-05-10):** all 8 open findings (F-M-01..F-M-04, F-L-01..F-L-04) closed by inline patches. Re-gate recorded in `review-gates.yaml gates.feature_map.notes`.

**Scope verified:**

- **Theme coverage** — every `vision.md §4` theme has ≥ 1 feature: TH-01 (001/002/005/006), TH-02 (007/008), TH-03 (010), TH-04 (011), TH-05 (012), TH-06 (003/004/005), TH-07 (009), TH-08 (002). No P1 theme is missing.
- **MVP-scope adherence** — no feature in service of a `vision.md §9` out-of-scope item (no Parent app, no Teacher app, no web, no on-device LLM, no offline mode, no PII collection, no streaks / variable-reward chests / push-notification re-engagement, no exported analytics, no public-prod). The §Risk & Complexity Notes "Out-of-scope discovery during decomposition" sub-bullet enumerates the omissions explicitly.
- **Locked decisions honoured** — Expo SDK 54 (002), `fastify-sse-v2 ^4` unscoped name per scaffold F-2 resolution (003), GPT-5 (007/011), streaming `gpt-4o-transcribe` (007), `tts-1-hd` voice `nova` (007), no parental gating in companion-pick (006), supervised-demo posture as compensating control for no end-user delete UI (005). None silently reversed.
- **Walking-skeleton candidate** — 002 `mobile-foundation-and-design-system` (paired with 003 for the smallest cross-tier vertical) is named in §Risk & Complexity Notes as the load-bearing W1 wave that closes scaffold F-1 / architecture OQ-09.
- **Graph integrity** — overview-table ↔ YAML 1:1 (12 ↔ 12); zero duplicates; every feature has an `estimated_slices` integer; the 4 auto-split features (003, 004, 007, 008) all have both `auto_split_from` set AND an Auto-Split Log entry. Topological sort yields a 7-wave DAG (W0..W7) with no cycles. Folder names are kebab-case with zero-padded 3-digit IDs; all 12 folders verified empty on disk at `features/NNN-feature-name/`.
- **Soft-warning rule** — 12 features < 15-feature threshold, no complexity warning required (notes confirm).

### High

(none)

### Medium

- **F-M-01 — Incorrect AP numbering inherited from `architecture.md §9` in 5 places across features 004, 006, 007.** *Location: feature-004 brief (Goal + Architecture sections), feature-006 brief (Open questions), feature-007 brief (Architecture sections).* The feature briefs cite AP numbers that do not match `architecture.md §9` (which is the canonical inheritance source). Specific mis-citations: (1) feature 004 *Architecture sections relevant* — `AP-13 (refusal-loop)` should be **AP-07** (refusal-loop trust break); AP-13 in §9 is "In-app purchases or upsell directed at children". (2) feature 004 *Architecture sections relevant* — `AP-19 (crisis-topic)` should be **AP-15** (crisis topic without escalation path); AP-19 in §9 is "Unsafe physical-action prompts". (3) feature 004 *Goal* — "redirect-to-grown-up branch for crisis topics per AP-19" should be **AP-15**. (4) feature 006 *Open questions* — "AP-13 refusal-loop guard" should be **AP-07**. (5) feature 007 *Architecture sections relevant* — `AP-09 (streaming-back-pressure)`; AP-09 in §9 is "Trusting Whisper-class ASR on child voices without a child-tuned comparison" — streaming back-pressure is not in the AP list at all. Substance of each brief remains correct (refusal-loop, crisis-topic, and back-pressure concerns are all real) — only the §9 numeric inheritance is wrong. Once feature-level `intent.md` files are generated and inherit from §9 by number, these citations will surface incorrect mitigations. *Suggested action:* in this feature-map, rewrite the five citations to AP-07 / AP-15 / AP-07 / drop-or-rename-AP-09; an alternative is to drop bare AP numbers and cite by name (e.g., "AP-07 refusal-loop trust break") so future §9 renumbering does not re-break this. **Resolution (2026-05-10):** all 5 citations rewritten to name-based form (AP-07 / AP-15 / AP-07 / AP-09 Speech-recognition bias on child voices) immune to §9 renumbering; back-pressure framing demoted to a feature-007 operational note. See feature-004 brief (Goal + *Architecture sections relevant*), feature-006 brief (*Open questions*), feature-007 brief (*Architecture sections relevant* + *Open questions*).

- **F-M-02 — AP-12 (Analytics SDK leakage to third parties) has no feature-brief touchpoint.** *Location: feature-map.md §Per-Feature Briefs (all 12 briefs).* `architecture.md §9 AP-12` mandates "zero third-party analytics SDKs in the dependency graph (CI dep-allowlist enforces); first-party server-side metrics only", and `§7 Logging / observability` codifies the dep-allowlist as a CI gate. No feature claims ownership of the dep-allowlist enforcement or the first-party metrics path. The natural owner is either feature 003 (`gateway-foundation-and-auth`, since `pino` server-side metrics live there) or feature 002 (`mobile-foundation-and-design-system`, since the mobile dep-allowlist gate is part of the Turborepo CI baseline). With no feature owning AP-12, the SM-05-adjacent "zero analytics-SDK exfiltration" guarantee has no home in the slice graph and is at risk of being silently dropped during implementation. *Suggested action:* add a one-line touchpoint to feature 002 (or 003) *Architecture sections relevant* explicitly listing AP-12, and add a corresponding slice-level CI dep-allowlist check to the feature-level plan when the orchestrator gets there. **Resolution (2026-05-10):** AP-12 added to feature 002 and feature 003 *Architecture sections relevant* lines (002 owns the Turborepo CI dep-allowlist gate; 003 owns first-party `pino` server metrics); a CI dep-allowlist bullet enumerating the disallowed analytics SDKs added to feature 002's *Open questions for feature-level Clarify*. See feature-002 brief and feature-003 brief.

- **F-M-03 — AP-19 (Unsafe physical-action prompts) has no feature-brief touchpoint.** *Location: feature-004 brief.* `architecture.md §9 AP-19` requires "a dedicated physical-safety classifier rule in the §5 post-LLM moderation path (regex + classifier on the 'try X yourself' template intersected with a hazard list); strict refusal." Feature 004 (`gateway-kid-safe-sandwich`) is the natural and only sensible owner — it owns post-LLM sliding-window moderation, the refusal taxonomy, and the system-prompt assembler. Its Goal enumerates pre-LLM mod, post-LLM mod, refusal taxonomy, refusal-loop-escape, and crisis-topic redirect, but does **not** mention the AP-19 physical-action classifier rule. This is a P1 safety mitigation per §9 that will silently fall out of feature-004's slice plan if not flagged. *Suggested action:* extend feature 004's Goal sentence to include "physical-action hazard refusal (per AP-19: 'try licking the battery' template)", and add AP-19 to feature 004's *Architecture sections relevant* line. **Resolution (2026-05-10):** feature 004's Goal now includes the physical-action hazard refusal clause (AP-19: "try X yourself" template intersected with a hazard list — knives, medicine, batteries, etc.); `AP-19 Unsafe physical-action prompts` added to feature 004's *Architecture sections relevant* line. See feature-004 brief.

- **F-M-04 — AP-20 (Persona-as-authority misuse) has no feature-brief touchpoint.** *Location: feature-004 brief (system-prompt assembler).* `architecture.md §9 AP-20` requires "explicit persona-scope in the system prompt — *'I'm just a friend who likes stories — for that question, ask a grown-up'*; refusal taxonomy redirects in §5." The natural owner is feature 004's system-prompt assembler (persona-block authoring) and its refusal-taxonomy ownership; a partial co-owner is feature 011 (adaptive-content) where Learning Time most often surfaces medical / behavioural / disciplinary questions. Neither brief mentions AP-20 or the persona-scope clause. *Suggested action:* add an explicit "persona-scope clause (AP-20: 'I'm just a friend — for that, ask a grown-up')" to feature 004's persona-block enumeration, and add AP-20 to feature 011's *Architecture sections relevant* line. **Resolution (2026-05-10):** feature 004's persona-block enumeration now includes the explicit AP-20 persona-scope clause ("I'm just a friend who likes stories — for that question, ask a grown-up"); `AP-20 Persona-as-authority misuse` appended to both feature 004's and feature 011's *Architecture sections relevant* lines; feature 011's *Open questions* now flags persona-scope enforcement on medical / behavioural / disciplinary "why" questions, deferring to feature 004's refusal taxonomy. See feature-004 brief and feature-011 brief.

### Low

- **F-L-01 — `architecture.md §10 OQ-01` (gateway-vs-Realtime-API revisit trigger) is not cited by any feature brief.** *Location: feature-007 brief (and §Risk & Complexity Notes — Cross-feature integration risks).* The trigger ("p50 > 1.5 s sustained AND red-team pass-rate stays at SM-05's 0-failures") is measured inside the feature-007 streaming pipeline. Without an OQ-01 pointer in feature 007's Open questions, the threshold will be measured but not tied back to the architectural revisit decision. *Suggested action:* add OQ-01 as a one-line bullet in feature 007's *Open questions for feature-level Clarify*. **Resolution (2026-05-10):** OQ-01 (gateway-vs-Realtime-API revisit trigger) added as a sub-bullet under feature 007's *Open questions for feature-level Clarify*, citing `architecture.md §10` and the p50 > 1.5 s + SM-05 0-failures decision threshold. See feature-007 brief.

- **F-L-02 — `architecture.md §10 OQ-02` (child-tuned ASR comparison benchmark) is not cited by any feature brief.** *Location: feature-007 brief or feature-008 brief.* OQ-02 commissions a 4-week WER benchmark of `gpt-4o-transcribe` vs. Speechmatics vs. Soapbox/SoundHound on ages 4–7 and 8–10, with explicit "MUST NOT block scaffold" framing. The natural owner is feature 007 (gateway-side STT) with mobile-side instrumentation in feature 008. Neither brief cites OQ-02. *Suggested action:* add OQ-02 to feature 007's *Open questions for feature-level Clarify* as the canonical place where the WER-by-age-band report is consumed. **Resolution (2026-05-10):** OQ-02 (child-tuned ASR comparison benchmark — `gpt-4o-transcribe` vs. Speechmatics vs. Soapbox/SoundHound, WER-by-age-band report for ages 4–7 and 8–10) added as a sub-bullet under feature 007's *Open questions for feature-level Clarify*, with the explicit "MUST NOT block scaffold or this feature's slice 1" framing preserved. See feature-007 brief.

- **F-L-03 — `architecture.md §10 OQ-04` (per-device-local memory vs. future Parent-app hand-off seam) is not cited by any feature brief.** *Location: feature-005 brief.* OQ-04 explicitly says "The MVP must not pre-decide this; the schema in §6.1 is intentionally export-friendly (UUID v7 ids, no opaque blobs)." Feature 005 owns the §6.1 store and is therefore the natural OQ-04 reference site. Its Open questions list storage-location confirmation (Q-05) but not the future-export seam (OQ-04). *Suggested action:* add OQ-04 to feature 005's *Open questions for feature-level Clarify* so the schema's export-friendliness is tracked as a feature-level review criterion. **Resolution (2026-05-10):** OQ-04 (per-device-local memory vs. future Parent-app hand-off seam) added as a sub-bullet under feature 005's *Open questions for feature-level Clarify*; the §6.1 schema's export-friendliness (UUID v7 ids, no opaque blobs, no opaque vector embeddings) is now an explicit feature-level Phase-4 review criterion. See feature-005 brief.

- **F-L-04 — Feature 011 has only a transitive (not direct) dependency on feature 005 despite explicitly consuming `MemorySnippet kind=preference` storage.** *Location: feature-011 YAML graph entry + brief.* Feature 011's Goal reads "per-session and cross-session via feature 005 memory snippets of `kind=preference` storing 'current reading level'", but its `depends_on: [004, 010]` lists only feature 004 and feature 010 — not feature 005. The transitive chain (011 → 010 → 008 → 006 → 005) ensures correct sequencing, so the wave plan is sound, but the direct contract — feature 011 reads/writes `MemorySnippet.content` of `kind=preference` shaped by feature 005 — is not expressed in the graph. *Suggested action:* either add `005` to feature 011's `depends_on`, or add a one-line note in feature 011's brief explaining that the runtime contract is `MemorySnippet` (owned by 005) carried over the transitive chain. **Resolution (2026-05-10):** chose the second option to avoid graph noise — feature 011's Goal now has a *Runtime data contract* sub-bullet documenting that 011 reads/writes `MemorySnippet.content` records of `kind=preference` (owned by feature 005), reaching 005 via the transitive chain 011 → 010 → 008 → 006 → 005; no direct `depends_on` edge added (chain is sufficient for wave ordering). See feature-011 brief.
