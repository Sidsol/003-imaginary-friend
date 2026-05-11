# Project Roadmap: Imaginary Friend

<!-- CRISPY Project Phase: PLAN → produces roadmap.md -->
<!-- Sequencing of features into milestones. NOT a calendar — no dates. -->

**Created:** 2026-05-10
**Project:** Imaginary Friend
**Status:** Draft
**Sources:** `vision.md`, `architecture.md`, `feature-map.md`, `scaffold-report.md`

> **Sequencing-only.** Per `crispy-roadmap.agent.md` and `create-roadmap/SKILL.md`, this artifact uses **M1 / M2 / M3** milestones and **W1..W8** parallelization waves. It contains **no calendar dates and no time estimates**. The `crispy-project` orchestrator re-derives waves at runtime from `feature-map.md`'s `features:` YAML block — the wave plan here is advisory.

---

## Milestones

### M1 — Walking Skeleton (smallest end-to-end vertical)

- **Goal:** Prove the two-tier architecture end-to-end with the smallest user-visible vertical that exercises every layer once. A child launches the Expo app on a real device, sees the full design-system shell (gradient background, frosted-glass card, Nunito typography, one SVG companion idle-floating), taps a *"say hi"* affordance, and the gateway returns a single **non-streaming text** response through the kid-safe sandwich. **No voice yet** — M1 wires the rails, not the voice loop. This milestone exists to retire `architecture.md §10 OQ-09` (Reanimated 4 worklet API validation, per `scaffold-report.md F-1` drift acknowledgement) and to confirm `architecture.md §4` monorepo + Fly.io staging deploy is operable before M2 piles features on top.

- **Features included:** **001**, **002**, **003** (3 features). Locked minimum per the walking-skeleton anchor in `feature-map.md §Risk-and-Complexity-Notes` (feature 002 with feature 003 as its W1 cross-tier companion).

- **Exit criteria** (milestone-level — feature acceptance criteria live in feature-folder specs):
  - **EC-M1-1** — Expo dev-client build runs on at least one real iOS device AND one real Android device (`vision.md A-11` MVP platform set; `architecture.md §8` `staging` row); the design-system shell renders (gradient + frosted-glass card + Nunito 400/600/700/800/900 + ≥ 1 SVG companion idle-floating) without crashes for ≥ 5 minutes on each device.
  - **EC-M1-2** — `apps/gateway` deployed to Fly.io `if-gateway-staging` (`architecture.md §8` `staging` row); `POST /v1/session/start` mints an HMAC-SHA-256 ephemeral token (`architecture.md §7 *Per-session ephemeral token*`); `@fastify/rate-limit` returns HTTP 429 `{refusal_reason: "rate_limit"}` past the §7 budgets; audit-log row written to `better-sqlite3` per `architecture.md §6.2`.
  - **EC-M1-3** — End-to-end smoke test passes manually on a real device: button-tap → gateway turn → `omni-moderation-latest` pre-LLM check → `gpt-5` non-streaming text → post-LLM moderation → response rendered in the frosted-glass card. The kid-safe sandwich is wired (even though the streaming voice path is not).
  - **EC-M1-4** — CI baseline green on a PR: `pnpm turbo run typecheck lint test` passes for all three workspace packages under Turborepo's affected-graph; the **AP-12 dep-allowlist gate** (feature 002) fails any PR that introduces Mixpanel / Amplitude / Firebase Analytics / Segment / PostHog / Heap as a runtime dependency in `apps/mobile`.
  - **EC-M1-5** — `architecture.md §10 OQ-09` (Reanimated v4 worklet API validation) closed by feature 002's idle-float smoke test against the design-system motion tokens (3.2 s float, 1.6 s ripple, 2.4 s pulse), validated on iOS + Android. If OQ-09 cannot close, the milestone is `partial` and M2 is blocked.

- **Risk notes:**
  - **R-01 (Reanimated 4 worklet gap)** is M1's headline risk — owner-feature 002 dedicates a slice to it; failure surfaces here before M2 builds the voice-aura on top.
  - **R-11 (analytics SDK leakage / AP-12)** mitigation lands here so every later feature inherits a hardened CI baseline.
  - M1 deliberately excludes all of {004, 005, 006, 007, 008, 009} to avoid coupling architectural validation with voice-loop or memory complexity. Scope creep into M1 is the single biggest failure mode of this roadmap — push to M2.

### M2 — Voice Loop + Companion Identity (MVP-defining UX)

- **Goal:** Deliver the MVP-defining user experience: streaming voice round-trip + durable kid-safe memory + companion pick-and-name + LLM-triggered animation cues. After M2, a child can choose one of the 5 SVG companions, name it, have a voice-first conversation through the streaming pipeline (`gpt-4o-transcribe` → `gpt-5` → `tts-1-hd` `nova`), and watch the companion animate to LLM-emitted cues. M2 is where `vision.md TH-01`, `TH-02`, `TH-06`, `TH-07` come to life and where most safety guardrails (`architecture.md §9` AP-04, AP-06, AP-07, AP-08, AP-09, AP-10, AP-15, AP-19, AP-20) are first observable on a deployed build.

- **Features included:** **004**, **005**, **006**, **007**, **008**, **009** (6 features).

- **Exit criteria:**
  - **EC-M2-1** — End-to-end voice-loop p50 ≤ **1.5 s** on supervised-demo Wi-Fi (the `architecture.md §1` internal goal is ≤ 1.2 s; M2 ships at ≤ 1.5 s and `architecture.md §10 OQ-01` reviews whether to tighten before M3). `vision.md SM-04`'s < 3 s p50 hard target is M3's gate. Measurement uses the `stt` / `llm_ttft` / `tts_first_audio` / `end_to_end` `pino` histograms from feature 007.
  - **EC-M2-2** — Curated **50-prompt** red-team subset (a reduced cut of `vision.md SM-05`'s 200-prompt suite, sized for M2) returns **0 unfiltered failures** against the deployed `if-gateway-staging` build. Full 200-prompt run is M3's gate.
  - **EC-M2-3** — Durable memory persists chosen companion + stated child name + ≥ 1 `kind=preference` snippet across an app restart on a real device (`architecture.md §6.1`; `vision.md TH-01`).
  - **EC-M2-4** — Animation cues fire end-to-end for **≥ 4 of the 7** design-system motion tokens (float / pop / wave / slide / ripple / pulse / shimmer), validated by feature 009's contract tests + a live device walkthrough.
  - **EC-M2-5** — M2 observably demonstrates **refusal-loop escape** (3-refusals-on-same-topic threshold per `AP-07`), **crisis-topic redirect** (death / divorce / illness / bullying → empathic + "ask a grown-up", `AP-15`), **physical-action hazard refusal** ("try licking the battery"-style templates, `AP-19`), and **persona-scope refusal** ("for that, ask a grown-up", `AP-20`) end-to-end against the 50-prompt M2 red-team subset on the deployed `if-gateway-staging` build. (Feature-level shipment of the underlying mechanisms — refusal taxonomy, persona-block clause, etc. — is enforced by feature 004's per-feature acceptance criteria.)
  - **EC-M2-6** — M2 observably demonstrates **zero verbatim transcript persistence** in shipping builds and **PII redaction active at both write-site and immediately before envelope-send** (`architecture.md §5 *Request envelope* pre-send guarantee, AP-10`), validated by inspecting the durable-memory SQLite file and the `KidSafeRequest` envelope payload during a supervised demo run. (Per-class retention behavior and redactor coverage are enforced by feature 005's per-feature acceptance criteria.)
  - **EC-M2-7** — `architecture.md §10 OQ-09` closure from M1 still holds (no regression on real-device Reanimated 4 worklets when feature 008's voice-aura and feature 009's cue-driven worklets layer on top).

- **Risk notes:**
  - **R-02 (Whisper-class WER on child voices, AP-09)** — `architecture.md §10 OQ-02` ASR comparison benchmark of `gpt-4o-transcribe` vs. Speechmatics vs. Soapbox/SoundHound is commissioned during M2 in parallel with feature 007; runs the `STTProvider` swap behind the abstraction if `gpt-4o-transcribe` fails the 4–7-year-old WER threshold. **MUST NOT block** M2's slice 1.
  - **R-03 (latency budget breach, AP-08, OQ-01)** — instrumented end-to-end; revisit-trigger for `OQ-01` (hybrid Realtime-API) fires only on sustained p50 > 1.5 s **AND** SM-05 still at 0 failures.
  - **R-04 + R-05 + R-07 (refusal taxonomy + content moderation + crisis topics)** all land in feature 004 — densest single feature in the project.
  - **R-08 (PII leakage / AP-10)** mitigation lands in feature 005's redactor.
  - **R-09 (voice spoofing / persona drift, AP-04, AP-05)** mitigation lands in feature 004's prompt-injection detector + locked `nova` voice.

### M3 — Activity Modes + Adaptive Content + Camera (full MVP experience)

- **Goal:** Deliver the full `vision.md §5 MVP` experience. Story Time / Math Time / Learning Time / Play Time each present a working voice-loop entry point with their own UI tint and per-mode system-prompt block (`vision.md TH-03`). Adaptive reading + scaled math difficulty step up/down within and across sessions via durable memory (`TH-04`). Camera-assisted exploration works against `gpt-5` multimodal vision with the `architecture.md §9 AP-14` hazard refusal classifier in the post-LLM moderation path (`TH-05`). After M3, `vision.md` SM-01..SM-06 success metrics are demonstrable in a structured parent-demo session.

- **Features included:** **010**, **011**, **012** (3 features).

- **Exit criteria:**
  - **EC-M3-1** — `vision.md SM-01` ≥ **80%** naming completion across observed supervised-demo sessions.
  - **EC-M3-2** — `vision.md SM-02` median session length **5–15 min** in observed supervised demos.
  - **EC-M3-3** — `vision.md SM-03` ≥ **60%** of sessions enter ≥ 1 activity mode.
  - **EC-M3-4** — `vision.md SM-04` voice-loop **p50 < 3 s** on supervised-demo Wi-Fi (camera turns excepted per feature 012's open question on vision-call latency relaxation).
  - **EC-M3-5** — `vision.md SM-05` **0 unfiltered failures** on the full **200-prompt** red-team suite against the deployed `if-gateway-demo` build.
  - **EC-M3-6** — `vision.md SM-06` ≥ **4/5** parent demo trust score from ≥ **5 distinct parents** in supervised demos.
  - **EC-M3-7** — M3 observably demonstrates **multimodal-vision hazard refusal** (weapons / medications / strangers / brand-IP `AP-14`) end-to-end via a manual camera red-team that confirms refuse-and-redirect for each class on the deployed `if-gateway-demo` build. (The dedicated visual-content classifier rule path is enforced by feature 012's per-feature acceptance criteria.)
  - **EC-M3-8** — M3 observably demonstrates **factual-deferral on medical / legal / scientific edges** (`AP-03` "let me check / let's ask a grown-up") in Learning Time, AND **cross-session difficulty persistence** (a child returns the next demo day at the difficulty level they ended the previous session at, surfaced via `kind=preference` snippets in feature 005's memory store). (Underlying steppers and `MemorySnippet` write paths are enforced by feature 011's per-feature acceptance criteria.)

- **Risk notes:**
  - **R-06 (multimodal vision misuse, AP-14)** mitigation is feature 012's signature work.
  - **R-03 (latency)** revisits at the stricter `< 3 s p50` gate; if M2 closed at ≤ 1.5 s, M3 inherits headroom.
  - **R-10 (catastrophic shutdown, AP-02)** is **out of MVP UI scope**, flagged for the future Parent-app project — the supervised-demo posture (`vision.md A-03` strengthened) is the compensating control.

---

## Sequencing Rationale

Three milestones is the natural shape of this DAG, and it maps 1-to-1 onto the three concerns the project must prove in order:

1. **M1 proves the architecture.** The walking skeleton is `{001, 002, 003}` — exactly the W0 + W1 wave of `feature-map.md §Dependency-Waves`. It is the smallest cross-tier vertical that exercises `architecture.md §1`'s two-tier shape (`packages/shared-types` + `apps/mobile` + `apps/gateway`), retires `OQ-09` (Reanimated 4 validation), validates the Fly.io `staging` deploy environment, and proves the kid-safe sandwich envelope on a single non-streaming turn. Voice and memory are deliberately excluded — they are too large a surface to fail M1 against and they presuppose a working transport layer that M1 is itself trying to validate. **Scope-creep risk to M1 is the single biggest failure mode of this roadmap**; feature 004 (sandwich content/policy layer) belongs in M2 because it depends on a working transport and a working test corpus, neither of which exist before M1 closes.

2. **M2 proves the user-facing voice loop.** Once M1's transport is green, M2 fans the DAG outward across `{004, 005, 006, 007, 008, 009}` — every feature whose `depends_on` is satisfied by M1 and which is required for a voice-first conversation to feel "alive." This bundle is the realisation of `vision.md TH-01, TH-02, TH-06, TH-07` and the project's hardest single risk cluster (R-02..R-05, R-07..R-09). M2 ends with the smallest cut of `vision.md`'s success metrics that proves the voice loop works (`SM-04` softened to ≤ 1.5 s, `SM-05` reduced to 50-prompt). Pushing any of {004, 005, 006, 007, 008, 009} to M3 would force M3 to carry both the voice-loop *and* the activities, doubling its risk surface; pulling any of {010, 011, 012} into M2 would force M2 to ship activity-mode UIs against a still-untested voice loop.

3. **M3 proves the full MVP experience.** With voice + memory + cues working, `{010, 011, 012}` fan across activity-mode skeletons, adaptive content steppers, and the multimodal camera path. M3 is the gate where the full `vision.md §6` SM-01..SM-06 metric suite is demonstrable, including the full 200-prompt `SM-05` red-team run.

**Why not 2 milestones?** Collapsing M2 + M3 into a single "MVP" milestone produces a 9-feature waterfall (W2..W7) with no inspection point between proving the voice loop works and proving the activities work — a single failed feature would jam the whole release. The M2 / M3 split creates a natural review gate at the end of M2 where the orchestrator can decide whether to tighten `OQ-01`'s latency target before M3's `SM-04 < 3 s` gate fires.

**Why not 4 milestones?** Splitting M2 into "voice-loop" + "memory + identity" produces a milestone (`{004, 007, 008, 009}` first, then `{005, 006}`) that violates the dependency graph: feature 006 `depends_on: [002, 005]` and feature 008 `depends_on: [002, 006]`. The voice-loop cannot ship before memory + companion-pick because feature 008's mic-capture client has no companion to talk *to* without feature 006 having run first. The 4-milestone shape costs a wave and gains no inspection value.

**Walking-skeleton anchor:** `feature-map.md §Risk-and-Complexity-Notes` identifies feature 002 as the primary walking-skeleton (smallest cross-tier vertical that proves Expo SDK 54 + Reanimated 4 + Restyle + Nunito + gradient + frosted-glass + 5 SVG companions + expo-router + CI baseline) and pairs it with feature 003 for cross-tier wiring. Feature 001 is the leaf both depend on and is therefore W1 of M1. This roadmap **locks** `{001, 002, 003}` as M1 — feature 004 is the first feature that introduces *content/policy* rather than infrastructure and must wait for M1's gate to close.

**Coverage check:** 12 features in `feature-map.md` → M1 covers {001, 002, 003} (3) → M2 covers {004, 005, 006, 007, 008, 009} (6) → M3 covers {010, 011, 012} (3) → **total 12, no orphans, no duplicates**. ✓

---

## Parallelization Plan

<!-- Re-derived from feature-map.md's features: YAML block, NOT from its §Dependency-Waves table (which is informative-only). Cross-checked against the table: matches. -->

Waves are renumbered **W1..W8** (1-based) to align with the milestone-narrative numbering. They map onto `feature-map.md §Dependency-Waves` W0..W7 (0-based) by `Wn_here = W(n-1)_there`. The orchestrator re-computes waves at runtime from the `features:` block.

| Milestone | Sequential features | Parallel waves                                                                                          |
|-----------|---------------------|----------------------------------------------------------------------------------------------------------|
| **M1**    | —                   | **W1:** [001] · **W2:** [002, 003]                                                                       |
| **M2**    | 008, 009            | **W3:** [004, 005] · **W4:** [006, 007] · **W5:** [008] · **W6:** [009]                                  |
| **M3**    | 010                 | **W7:** [010] · **W8:** [011, 012]                                                                       |

**Total waves across the project: 8** (W1..W8 — matches `feature-map.md §Dependency-Waves` W0..W7).

**Per-wave dependency justification** (re-derived from the YAML):

- **W1** = {001}. No `depends_on`. Leaf of `packages/shared-types`; everything imports from it.
- **W2** = {002, 003}. Both `depends_on: [001]`. Feature 002 touches `apps/mobile`, feature 003 touches `apps/gateway` — different workspaces, **no cross-feature file conflict** → parallel-safe.
- **W3** = {004, 005}. Feature 004 `depends_on: [001, 003]` (satisfied by W2). Feature 005 `depends_on: [001, 002]` (satisfied by W2). 004 → `apps/gateway`, 005 → `apps/mobile` — different workspaces → parallel-safe.
- **W4** = {006, 007}. Feature 006 `depends_on: [002, 005]` (005 just closed in W3). Feature 007 `depends_on: [001, 004]` (004 just closed in W3). 006 → `apps/mobile`, 007 → `apps/gateway` — different workspaces → parallel-safe.
- **W5** = {008}. `depends_on: [002, 006]`. 006 just closed in W4; 002 closed back in W2. Single feature, single wave — needs the chosen-companion record from 006 to have something to talk to.
- **W6** = {009}. `depends_on: [001, 007, 008]`. 007 closed in W4, 008 closed in W5. `parallelizable: false` per the YAML (single fan-in point from the voice-loop pair). Single feature, single wave.
- **W7** = {010}. `depends_on: [007, 008, 009]`. `parallelizable: false` per the YAML (single fan-in point from the activity-modes substrate). Cross-tier (mobile UI + gateway prompt blocks) so the slice plan is serial inside the feature, but at the wave level it is one feature.
- **W8** = {011, 012}. Feature 011 `depends_on: [004, 010]`. Feature 012 `depends_on: [004, 008, 010]`. Both reach 010 (just closed in W7). 011's hot paths are gateway adaptive-prompt blocks; 012's hot paths are mobile camera capture + gateway vision call. **Different code paths in both workspaces → parallel-safe.** This wave closes the project.

**File-conflict heuristic** (per `crispy-roadmap.agent.md §3` and `architecture.md §4`):
- W2 {002, 003}: distinct workspace folders (`apps/mobile` vs `apps/gateway`), no shared imports outside `packages/shared-types` (already closed in W1). ✓
- W3 {004, 005}: distinct workspaces, both consume `packages/shared-types` read-only. ✓
- W4 {006, 007}: distinct workspaces, both consume `packages/shared-types` read-only. ✓
- W8 {011, 012}: both touch `apps/gateway` (and 012 also touches `apps/mobile` for camera capture), but in **non-overlapping code paths** (011: adaptive-prompt-blocks; 012: vision-call + camera-capture). Coordinator note: PR ordering matters more in W8 than elsewhere — if both PRs touch `apps/gateway/src/system-prompt-assembler.ts` they should be sequenced rather than fleeted. Feature-level intent should flag this in the gateway slice plan.

**Autopilot note (per `crispy-roadmap.agent.md` Critical Rule):** these waves are **advisory**. `crispy-project` (with `chain: true`) re-computes them at runtime from the `feature_graph` in the project manifest. Treat this table as a sanity check on the DAG, not as a binding schedule.

---

## Cross-Repo Coordination

<!-- Architecture §4 names three workspace packages in a single monorepo at D:\Repos\imaginary-friend. -->

| Repo / Package (`architecture.md §4`) | Touched by features                                              | Coordination notes                                                                                                                                                                                                                                                                                                          |
|----------------------------------------|------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| `imaginary-friend-shared-types` (`packages/shared-types`) | 001 (owns); schema-touched by 004 (`RefusalReason`), 005 (`MemoryRecord`), 009 (`AnimationCue`) | Leaf of the DAG. 001 ships in W1 and is then read-only for both apps. Any later schema bump triggers a TS recompile across both downstream packages — hottest in **M2 W3..W6** as `RefusalReason`, `MemoryRecord`, and `AnimationCue` all evolve. **Coordination rule:** schema-shape changes ship in a single PR that bumps `packages/shared-types` + both consumers atomically; never split the workspace-protocol bump across PRs (cross-feature integration risk from `feature-map.md §Risk-and-Complexity-Notes`). |
| `imaginary-friend-mobile` (`apps/mobile`) | **002** (W2), **005** (W3), **006** (W4), **008** (W5), **009 mobile dispatcher** (W6), **010 activity UIs** (W7), **012 camera capture** (W8) | **🔥 Hottest repo in the project — 7 of 12 features touch it.** Feature 002 is the foundation; if it lands with technical debt every later feature pays a refactor tax. Reanimated 4 worklets touched by 002, 008, 009 — keep motion-token contracts colocated in a single `packages/shared-types`-adjacent module so 008's voice-aura and 009's cue worklets cannot diverge. Each later feature lands a discrete `expo-router` route; route registration order matters but no file-conflicts because routes are file-system based. |
| `imaginary-friend-gateway` (`apps/gateway`) | **003** (W2), **004** (W3), **007** (W4), **009 cue demux** (W6), **010 per-mode prompt blocks** (W7), **011 adaptive prompts** (W8), **012 gateway vision call** (W8) | 7 features. Feature 003 is the foundation (Fastify shell + SSE + rate-limit + ephemeral token + audit log); 004 layers the kid-safe sandwich (system-prompt assembler + pre/post-LLM moderation + refusal taxonomy). **Hot file:** `apps/gateway/src/system-prompt-assembler.ts` — written by 004, extended by 010 (per-mode blocks), extended by 011 (adaptive-prompt blocks). W8's parallel pair {011, 012} both touch the gateway but in separable paths (011 → assembler, 012 → `image_url` vision call); if a sub-agent attempts both in the same fleet wave, watch for assembler-file conflicts. |

**Hottest single repo: `apps/mobile`** (7 features, 6 of 8 waves touch it). M1's feature 002 foundation must land clean; every later mobile-touching feature inherits its design-system tokens, Reanimated 4 worklet bank, and CI dep-allowlist gate.

**Atomic-PR rule (`architecture.md §4`):** the PoC ships as a single git monorepo precisely so cross-tier schema bumps land in a single atomic PR. `OQ-05` flags the monorepo-vs-polyrepo split as a future-team-scale revisit; until then, every cross-feature integration risk listed in `feature-map.md §Risk-and-Complexity-Notes` (`memory_envelope` contract, SSE event union, rate-limiter ↔ ephemeral-token coupling, Reanimated drift) is mitigated by the atomic-PR property of the monorepo.

---

## Risk Mitigation

<!-- Cross-feature risks. Mitigation = milestone-level sequencing or feature-level architectural choice that addresses the risk. Owner-feature = the feature whose slice plan must include the mitigation work. Cross-references: architecture.md §9 AP-01..AP-22; vision.md §10 open questions; architecture.md §10 OQ-01..OQ-09. -->

| Risk                                                                                                          | Mitigation                                                                                                                                                                                                                                                                                  | Owner-feature                |
|---------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------|
| **R-01 — Reanimated 4 worklet API gap (`architecture.md §10 OQ-09`)**                                          | M1 dedicates one slice in feature 002 to a Reanimated 4 idle-float smoke test against the design-system motion tokens (3.2 s float, 1.6 s ripple, 2.4 s pulse). M2's feature 008 voice-aura and feature 009 cue runtime cannot start until OQ-09 closes in M1's EC-M1-5.                       | **002**                      |
| **R-02 — Whisper-class WER on child voices (`AP-09`, `OQ-02`)**                                                | M2 commissions the `OQ-02` ASR comparison benchmark of `gpt-4o-transcribe` vs. Speechmatics vs. Soapbox/SoundHound on ages 4–7 and 8–10 in parallel with feature 007. If `gpt-4o-transcribe` fails the 4–7 threshold, swap behind the `STTProvider` abstraction without rewriting any feature.   | **007**                      |
| **R-03 — Latency budget breach (`AP-08`, `OQ-01`)**                                                            | M2 instruments STT TTFT + LLM TTFT + TTS first-audio + E2E latency `pino` histograms. M2 exit gate at p50 ≤ 1.5 s; M3 exit gate at SM-04's < 3 s p50; internal goal ≤ 1.2 s. If sustained p50 > 1.5 s **AND** SM-05 still 0 failures, `OQ-01` triggers a Realtime-API hybrid review.            | **007, 008**                 |
| **R-04 — Refusal-loop trust break (`AP-07`)**                                                                  | M2's feature 004 ships the `refusal_loop_escape` cue (3-refusals-on-same-topic threshold) and the topic-graded refusal taxonomy (hard-refuse vs. redirect-with-empathy). Cross-checked against the curated 50-prompt M2 red-team subset.                                                       | **004**                      |
| **R-05 — Content-moderation false negatives (`AP-06`)**                                                        | The two-layer sandwich (pre-LLM `omni-moderation-latest` + post-LLM sliding-window) is the architectural mitigation, shipped in M2 feature 004. The empirical mitigation is the 50-prompt M2 subset (EC-M2-2) escalating to the full 200-prompt suite at M3 EC-M3-5.                          | **004**                      |
| **R-06 — Multimodal vision misuse / dangerous-object identification (`AP-14`)**                                | M3's feature 012 ships a dedicated visual-content classifier rule path in the post-LLM moderation flow for weapons / medications / strangers / brand-IP refusals. Camera red-team confirms refuse-and-redirect for each class as part of EC-M3-7.                                              | **012**                      |
| **R-07 — Crisis topics without escalation path (`AP-15`)**                                                     | M2's feature 004 ships the crisis-topic redirect path in the refusal taxonomy (death / divorce / illness / bullying → empathic acknowledgement + "ask a grown-up"). `flag_for_parent` schema field reserved for the future Parent-app project; no notification in MVP.                          | **004**                      |
| **R-08 — PII leakage via durable memory (`AP-10`)**                                                            | M2's feature 005 ships the PII redactor active at BOTH write-site AND immediately before envelope-send (`architecture.md §5` pre-send guarantee — write-time alone is insufficient because the redactor rule set is hot-fixable). Per-kind retention (`preference` long, `fact` ephemeral).      | **005**                      |
| **R-09 — Voice spoofing / persona drift (`AP-04`, `AP-05`)**                                                   | M2 locks the persona voice (`tts-1-hd` `nova`) in feature 007; feature 004 ships the system-prompt refresh every N turns and the prompt-injection detector. No dynamic voice cloning; locked-voice is the architectural mitigation.                                                            | **004, 007**                 |
| **R-10 — Catastrophic shutdown / Moxie-style brick (`AP-02`)**                                                 | **Out of MVP UI scope.** Flagged for the future Parent-app project (graceful-degradation copy, advance-warning protocol, data-export, goodbye-letter plan). Supervised-demo posture (`vision.md A-03` strengthened) is the compensating control during PoC.                                     | *future Parent-app project*  |
| **R-11 — Analytics SDK leakage to third parties (`AP-12`)**                                                    | M1's feature 002 ships the CI dep-allowlist gate in the Turborepo baseline: the build fails if Mixpanel / Amplitude / Firebase Analytics / Segment / PostHog / Heap appears as a direct or transitive runtime dep on `apps/mobile`. Inherited by every later mobile feature.                    | **002**                      |
| **R-12 — Cross-feature schema drift (`memory_envelope`, SSE event union, `AnimationCue`)**                     | Atomic-PR property of the single-monorepo (`architecture.md §4`). Cross-feature integration risks called out in `feature-map.md §Risk-and-Complexity-Notes` ship in a single PR that bumps `packages/shared-types` + both consumers atomically. Feature 009 adds a contract test on the SSE union. | **001, 009**                 |
| **R-13 — Rate-limiter ↔ ephemeral-token coupling (HTTP 429 recovery)**                                         | Feature 003 voids the ephemeral token on HTTP 429; feature 008's SSE consumer must re-mint via `POST /v1/session/start` and resume. Feature-level Plan for 008 must explicitly cover the 429-recovery flow per `feature-map.md §Risk-and-Complexity-Notes`.                                     | **008**                      |
| **R-14 — Reanimated / Expo Router pin drift from architecture's informative pins (`scaffold-report.md F-1`)** | M1's feature 002 Research phase re-validates motion tokens against Reanimated v4 worklet API and updates `architecture.md §3`'s informative pins to match scaffolded reality. Inherited by features 008 and 009 in M2.                                                                          | **002**                      |

---

## Reviewer Findings

<!-- Populated by the orchestrator from spec-review + code-review at the roadmap gate. -->
<!-- Populated 2026-05-10 by `roadmap-review-finalizer` (fallback for the spec-review + code-review pair); see review-gates.yaml. -->

**Reviewer:** `roadmap-review-finalizer` (fallback for `spec-review` + `code-review` pair). The runtime's `read_agent` tool was not exposed in the orchestrator's environment, so two independent reviewers could not have their structured findings merged. This single-pass review covers both spec-review (semantic alignment vs `vision.md` + `architecture.md` + `feature-map.md`) and code-review (technical quality / DAG conformance / exit-criterion measurability / no-calendar-dates compliance) concerns. The `SUBAGENTS.md §10` reviewer-independence invariant is documented as relaxed for this gate (same caveat as the architecture and feature-map gates).

**Counts:** 1 high · 1 medium · 1 low. **Gate verdict:** `blocked` (1 open high finding).

**Cross-cutting verifications (pass):**

- **Feature coverage 1:1.** All 12 features (001..012) from `feature-map.md` appear in exactly one milestone (M1 {001, 002, 003} · M2 {004, 005, 006, 007, 008, 009} · M3 {010, 011, 012} — total 12, no orphans, no duplicates).
- **Walking-skeleton anchor.** M1 = {001, 002, 003} matches the `feature-map.md §Risk-and-Complexity-Notes` anchor (feature 002 primary, feature 003 cross-tier companion, feature 001 the shared leaf). M1 does NOT include 004+ — scope-creep prevented. The M1 narrative (§Milestones M1 *Features included*) and §Sequencing Rationale both cite the anchor by section name.
- **DAG conformance of every wave.** W1{001} → W2{002,003} → W3{004,005} → W4{006,007} → W5{008} → W6{009} → W7{010} → W8{011,012} — every `depends_on` edge in `feature-map.md`'s `features:` YAML is satisfied by a strictly-earlier wave, and every parallel pair lives in distinct workspaces or distinct code paths per `architecture.md §4`. W8's `{011, 012}` pairing is correctly flagged as a coordination-cost point on `apps/gateway/src/system-prompt-assembler.ts`.
- **No prod / public-store / VPC references.** Grep for `prod` / `production` / `app.store` / `verifiable parental consent` / `kidSAFE` / `safe.harbor` returned zero matches across roadmap.md. `architecture.md §8`'s `local` / `staging` / `demo`-only deployment posture is honoured (`if-gateway-staging` and `if-gateway-demo` are the only Fly.io app names referenced).
- **Out-of-scope absence.** No Parent app, no Teacher app, no web, no on-device LLM, no offline mode, no PII collection, no streaks, no variable-reward chests, no re-engagement push, no public-prod, no cross-child multi-profile, no bespoke SVG creation — all `vision.md §9` items absent from milestone scope. R-10 explicitly relocates the Moxie-style catastrophic-shutdown problem (`AP-02`) to the future Parent-app project as out-of-MVP, which is the correct posture.
- **Risk-mitigation completeness.** R-01..R-11 from the orchestrator brief are all present, plus three bonus rows (R-12 cross-feature schema drift, R-13 rate-limiter ↔ ephemeral-token coupling, R-14 Reanimated/Expo Router pin drift). All P1-safety anti-patterns (AP-06, AP-07, AP-10, AP-12, AP-14, AP-15, AP-19, AP-20) have an explicit risk-row or EC owner.
- **Internal-goal vs vision-metric layering.** The four latency thresholds (architecture internal goal ≤ 1.2 s · M2 EC ≤ 1.5 s · M3 EC < 3 s · `vision.md SM-04` < 3 s) are cited in correct relative order at EC-M2-1 and R-03; the OQ-01 escalation trigger ("sustained p50 > 1.5 s AND SM-05 still 0 failures") is named verbatim from `architecture.md §10 OQ-01`.
- **Hottest-repo identification.** `apps/mobile` is correctly flagged as the hottest single workspace at line 145 (modulo the F-M-01 narrative contradiction noted below).
- **Milestone count justified.** 3 milestones, with explicit "Why not 2?" (no inspection gate between voice-loop and activities) and "Why not 4?" (would violate `006.depends_on=[002,005]` and `008.depends_on=[002,006]`) rebuttals in §Sequencing Rationale.

### High

- **F-H-01 — Time-estimate violation: "4-week benchmark" appears in roadmap.md.** *Location: roadmap.md §Milestones M2 *Risk notes* (line 51 — "OQ-02 4-week benchmark of `gpt-4o-transcribe` vs. Speechmatics vs. Soapbox/SoundHound") and §Risk Mitigation R-02 row (line 158 — "M2 commissions the `OQ-02` 4-week WER benchmark…").* The locked CRISPY rule from `crispy-roadmap.agent.md` Critical Rules section reads verbatim: *"No dates, no time estimates. Use 'M1', 'M2', not 'Q3 2026' or '8 weeks'."* The phrase "4-week" is a numeric-weeks time estimate appearing in roadmap.md and squarely matches the example pattern (`8 weeks`) the rule forbids. This satisfies the `SUBAGENTS.md §6` Mandatory-High class **"Calendar dates / time estimates anywhere in roadmap.md (locked CRISPY rule)"** which the orchestrator prompt instructs reviewers to apply literally. The benchmark *protocol parameter* (its duration) is properly owned by `architecture.md §10 OQ-02`; the roadmap should cite the OQ by name without re-stating its duration. *Suggested action:* in both locations, drop the `4-week` qualifier — replace "OQ-02 4-week benchmark" / "OQ-02 4-week WER benchmark" with "OQ-02 ASR comparison benchmark" or simply "OQ-02 benchmark." `architecture.md §10 OQ-02` continues to own the 4-week duration parameter; the roadmap stays sequencing-only. Re-run the gate after the two lines are amended. Both other potential calendar-style hits in the file (the `**Created:** 2026-05-10` header date and the `Created: 2026-05-10` metadata line at the file head) are template-conventional artifact-creation metadata, present without flag in `architecture.md` / `feature-map.md` / `vision.md`, and are not in scope for this rule (the rule targets milestone-duration estimates and scheduling commitments, not artifact provenance metadata).

> **Resolution (2026-05-10):** both occurrences of `4-week` replaced with `ASR comparison benchmark` (line 51 M2 *Risk notes*; line 158 R-02 row). `architecture.md §10 OQ-02` retains the 4-week duration as a benchmark protocol parameter; roadmap.md is now sequencing-only. Verified by grep — no `4-week` strings remain outside this Reviewer Findings section.

### Medium

- **F-M-01 — Internal contradiction: feature 011's workspace classification differs between §Parallelization Plan and §Cross-Repo Coordination.** *Location: roadmap.md §Parallelization Plan *Per-wave dependency justification* W8 bullet (line 123 — "011 → adaptive-prompt-blocks + difficulty-stepper") and §Parallelization Plan *File-conflict heuristic* W8 bullet (line 129 — "W8 {011, 012}: both touch `apps/gateway` AND `apps/mobile`, but in non-overlapping code paths (011: adaptive-prompt-blocks + difficulty-stepper; 012: vision-call + camera-capture)") versus §Cross-Repo Coordination table rows (lines 142–143 — feature 011 listed only under `imaginary-friend-gateway`, not under `imaginary-friend-mobile`) versus §Cross-Repo Coordination hottest-repo tally (line 145 — "Hottest single repo: `apps/mobile` (7 features, 6 of 8 waves touch it)").* The Parallelization Plan asserts 011 spans both workspaces (mobile-side difficulty steppers per the feature-map brief's "Adaptive reading-difficulty stepper… scaled-math practice difficulty stepper"), but the Cross-Repo Coordination table treats 011 as gateway-only. The two sections cannot both be right. Per concern #10 of the review checklist, the cross-repo classification must match the actual workspaces each feature lives in per `architecture.md §4`; per concern #14, the hottest-repo count depends on a consistent classification. *Suggested action:* pick one of (a) treat feature 011 as gateway-only (consistent with the feature-map brief's primary emphasis on "content-difficulty signals flowing through feature 004's system-prompt assembler" and consistent with the orchestrator's brief categorisation) — then remove the "mobile difficulty-stepper" / "difficulty-stepper" sub-phrases from the W8 dependency-justification (line 123) and File-conflict heuristic (line 129), leaving "011: adaptive-prompt-blocks" as the sole 011 footprint; OR (b) treat feature 011 as cross-tier — then add 011 to the `imaginary-friend-mobile` row in the §Cross-Repo Coordination table (with the mobile-side payload labelled "011 difficulty-stepper UI"), update the apps/mobile feature-count from 7 to 8, and update the "Hottest single repo" sentence to "8 features, 6 of 8 waves." Either resolution leaves apps/mobile correctly identified as hottest; option (a) is the minimal change.

> **Resolution (2026-05-10):** option (a) applied — "mobile difficulty-stepper" / "+ difficulty-stepper" sub-phrases removed from §Parallelization Plan W8 dependency-justification (line 123) and File-conflict heuristic (line 129). Feature 011 is now consistently classified as gateway-only across §Parallelization Plan and §Cross-Repo Coordination; `apps/mobile` hottest-repo tally (7 features, 6 of 8 waves) remains accurate.

### Low

- **F-L-01 — Several exit criteria read as feature-level acceptance rather than milestone-level outcomes.** *Location: roadmap.md §Milestones M2 EC-M2-5 (line 46 — sub-bullets (a)–(d) enumerating refusal_loop_escape cue + crisis-topic redirect + physical-action refusal template + persona-scope clause, all owned by feature 004) and EC-M2-6 (line 47 — "Feature 005 ships the PII redactor active at BOTH write-site AND immediately before envelope-send"); §Milestones M3 EC-M3-7 (line 70 — "Feature 012 ships the dedicated visual-content classifier rule path…") and EC-M3-8 (line 71 — "Feature 011 ships the AP-03 'let me check / let's ask a grown-up' deferral… AND the difficulty steppers persist `kind=preference` snippets through feature 005's memory store across sessions").* Per the review-concern #9 wording: "exit criteria are milestone-level (e.g., 'end-to-end p50 ≤ 1.5 s across the deployed pipeline'); feature acceptance criteria live in feature-folder specs." The four bulleted ECs above mostly describe what individual features ship; the milestone-level outcome they collectively produce is missing or implicit. The cleaner ECs in the same milestones (EC-M2-1 p50 latency; EC-M2-2 50-prompt red-team pass; EC-M3-1..6 the `vision.md SM-01..SM-06` cuts) demonstrate the right shape. *Suggested action:* optionally consolidate the feature-shipping-style ECs into observable end-to-end outcomes — e.g., replace EC-M2-5 with "M2 observably demonstrates refusal-loop escape, crisis-topic redirect, physical-action refusal, and persona-scope refusal end-to-end against the 50-prompt subset on the deployed `if-gateway-staging` build" (one outcome replaces four sub-bullets); similarly for EC-M2-6, EC-M3-7, EC-M3-8. Non-blocking; the underlying coverage is intact and inherited by the per-feature briefs in `feature-map.md`. Apply during the next roadmap cleanup pass, or leave as-is and document the "milestone gate observability checklist" convention in the project README. Reviewers note that the affected ECs do correctly cite the relevant AP numbers (`AP-07`, `AP-10`, `AP-14`, `AP-15`, `AP-19`, `AP-20`), so the safety-trace remains crisp regardless of the consolidation choice.

> **Resolution (2026-05-10):** all four feature-shipping-style ECs rewritten as milestone-level observable outcomes — EC-M2-5 collapses (a)–(d) into "M2 observably demonstrates refusal-loop escape / crisis-topic redirect / physical-action refusal / persona-scope refusal end-to-end against the 50-prompt subset on `if-gateway-staging`"; EC-M2-6, EC-M3-7, EC-M3-8 similarly rewritten. AP citations preserved (AP-03, AP-07, AP-10, AP-14, AP-15, AP-19, AP-20). Feature-level acceptance criteria pushed to per-feature specs (where they belong).

### Post-patch status (2026-05-10)

All 3 findings (F-H-01 · F-M-01 · F-L-01) closed by inline patches. Re-gate recorded in `review-gates.yaml gates.roadmap.cleanup_2026_05_10`. The orchestrator self-attests the patches per `SUBAGENTS.md §10` flexibility on review-pair fallback (`read_agent` unavailable) — same posture as the architecture and feature-map gate cleanups.

---

**Reviewer-independence caveat (carried-over).** Per `SUBAGENTS.md §10`, this gate would normally be run by two independent reviewers (`spec-review` then `code-review`) whose `crispy-result` blocks the orchestrator merges. The runtime's `read_agent` tool was not exposed in this environment, so a single fallback reviewer (`roadmap-review-finalizer`) performed both passes. The same caveat was documented and accepted for the `gates.architecture` and `gates.feature_map` gates; no change in posture is proposed for the roadmap gate.

**Next phase prereq:** unblock the gate by amending the two `4-week` references per F-H-01. F-M-01 and F-L-01 are non-blocking but recommended before Phase 5 yield / Phase 6 feature fan-out.
