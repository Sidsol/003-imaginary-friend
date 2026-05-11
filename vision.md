# Project Vision: Imaginary Friend

<!-- CRISPY Project Phase: CLARIFY → produces vision.md -->
<!-- This document captures the project-level vision for a greenfield, multi-feature build. -->
<!-- A "project" is a CONTAINER of features. Individual features get their own spec.md later. -->

| Field        | Value                                                |
|--------------|------------------------------------------------------|
| **Project**  | Imaginary Friend                                     |
| **Folder**   | `crispy-docs/projects/003-imaginary-friend`          |
| **Date**     | 2026-05-09                                           |
| **Status**   | Draft                                                |

---

## 1. Problem & Opportunity

Children aged **4–10** learn most effectively through conversational, playful, emotionally-engaging interaction. Existing educational apps are largely tap-driven, isolating, and disconnected from how young children naturally explore the world — talking, asking "why", telling stories, and pretend play. Parents want their children to benefit from modern conversational AI, but off-the-shelf chat tools are not safe for young kids: they lack age-appropriate guardrails, voice-first UX, durable child-safe memory, and a visually warm interface designed for early readers.

The **Imaginary Friend child app** addresses this by giving a child a persistent, customizable, voice-first AI companion that plays, reads stories, and helps with early reading and math — remembering the child's name, interests, and preferences within a kid-safe envelope. Frosted-glass UI, rounded Nunito typography, gentle gradient backgrounds, and five animated SVG companions (Pip, Mochi, Violet, Sunny, Minty) make the experience feel like a magical friend rather than a productivity tool.

This project is a **proof-of-concept (PoC)** intended to demonstrate the experience to parents and let children play with it. It is **not commercial**: no accounts, no PII collection, no billing. Identity, verifiable parental consent, parent-facing dashboards, and teacher tooling are deferred to **future, separate projects** (a future Parent app and Teacher app are explicitly out of scope here).

---

## 2. Vision Statement

A child opens the app, picks one of five friendly blob companions, gives it a name, and from that moment has a voice-first imaginary friend who remembers them, plays with them, reads stories with them, helps with math and early reading, answers their endless "why" questions in age-appropriate ways, and even looks at things through the camera and chats about what it sees — all inside a warm, animated, kid-safe interface that an adult never has to log into for the child to start playing.

---

## 3. Target Users & Stakeholders

| Role | Description | Primary Concerns |
|------|-------------|------------------|
| **Child (primary user, ages 4–10)** | The child interacting with the companion. Pre-readers and early readers; voice is the primary input/output. | Fun, magical, easy to talk to; companion remembers me; never feels condescending; no friction (no logins). |
| **Parent (PoC observer / demo audience)** | The parent who installs the app, hands the device to the child, and observes. In MVP they are NOT a logged-in user — they are the audience the PoC must impress. | "Is this safe for my kid?", "Would I let them use this regularly?", visible kid-safe behavior, no PII collected, predictable content tone. |
| **Project sponsor / product owner** | Authors of the underlying spec; greenlights the PoC and decides whether to invest in the broader product (Parent app, Teacher app, commercial launch). | PoC clearly demonstrates the core experience; risks (COPPA, parental consent, identity) are surfaced and deferrable; design system is faithfully implemented. |
| **Implementation team (Phase 3 onward)** | Engineers and designers who will build the feature set. | Clear MVP boundary; coarse themes that map cleanly into a feature graph; explicit out-of-scope list to prevent scope creep. |
| **Future Parent app team** *(downstream stakeholder, out of scope here)* | The team that will later build the parent dashboard, identity, consent, and parental controls. | Clean handoff seam: durable kid-safe memory, safety envelope, and LLM provider abstraction must be designed so a future Parent app can plug in without rewriting features. |
| **Future Teacher app team** *(downstream stakeholder, out of scope here)* | The team that will later build classroom dashboards, rosters, and homework tooling. | Same handoff concerns at a multi-child / classroom scale. |

---

## 4. High-Level Capabilities (Feature Themes)

<!-- Coarse-grained — these will become the features in feature-map.md, not a final feature list. -->

| ID    | Theme                                          | Priority | Notes |
|-------|------------------------------------------------|----------|-------|
| TH-01 | Companion identity & persistence               | P1       | Child picks one of the five pre-made characters (Pip / Mochi / Violet / Sunny / Minty), names it, applies minor color/accessory tweaks. Durable kid-safe memory of name, birthday, favorite color, favorite toy, and stated interests. Fully bespoke SVG creation by the child is **Post-MVP**. |
| TH-02 | Voice-first conversation loop                  | P1       | STT → LLM → TTS round-trip is the primary interaction modality. Kid-tuned tone (warm, encouraging, never condescending). Voice-aura UI states (listening / thinking / speaking) with ripple, pulse, and gradient-tint shifts per the design system. |
| TH-03 | Structured activity modes                      | P1       | Dedicated UIs for Story Time (purple), Math Time (blue), Learning Time (green), Play Time (orange). Each mode uses its own activity tint and frosted-glass card layout. |
| TH-04 | Adaptive early-learning content                | P1       | Adaptive reading difficulty for guided reading, scaled math practice, and age-appropriate factual answers to open-ended "why" questions. Adaptation is per-child within current session and across sessions via durable memory; full personality evolution over months is **Post-MVP**. |
| TH-05 | Multimodal exploration (camera)                | P1       | Child shows real-world objects to the camera; companion identifies and discusses them. Frames sent to a cloud multimodal vision model — no on-device CV in MVP. |
| TH-06 | Kid-safe LLM envelope                          | P1       | Always-on safety system prompt, profanity / NSFW filter, refusal of unsafe topics, and child-safe scoping of any memory writes. Parent-configurable allow/deny lists and per-family topic focus are **Post-MVP**. |
| TH-07 | Animated character expression                  | P1       | LLM has a mechanism to trigger animation cues based on the child's interaction (idle float, pop, wave, slide, ripple, pulse, shimmer per design-system motion tokens). Companion drop-shadow and hue match the chosen character. |
| TH-08 | Cross-platform mobile shell & design system    | P1       | Expo / React Native iOS + Android (phone and tablet). Faithful implementation of the design system: Nunito typography, multi-stop gradient background, frosted-glass cards, pill buttons, the five companion SVGs, and the activity color palette. Web is **Post-MVP**. |

> Theme priority is uniformly **P1** because every theme is required for the PoC to demonstrate the core experience end-to-end. Sub-prioritization (which feature within a theme is MVP vs Post-MVP) belongs to `feature-map.md` in Phase 4.

---

## 5. MVP Definition

<!-- The smallest end-to-end slice of the project that delivers value. -->

**MVP includes:** TH-01 through TH-08 in their MVP scope as defined above:

- A child can open the app on iOS or Android (phone or tablet) with **no parental gating, no account, and no login**.
- The child picks one of the five pre-made companions, names it, and applies minor color/accessory tweaks.
- The child has a voice-first conversation with the companion using cloud STT (recommended: OpenAI Whisper), the latest OpenAI GPT model behind a provider-abstraction interface, and OpenAI TTS.
- The companion supports four activity modes: Story Time, Math Time, Learning Time, Play Time — each with its own UI tint and adaptive behavior.
- The companion supports camera-assisted exploration via the latest OpenAI multimodal vision model.
- Durable kid-safe memory persists the companion's name, the child's stated interests, and conversation context across sessions.
- An always-on kid-safe layer (system prompt + profanity / NSFW filter + refusal of unsafe topics) wraps every model call.
- The LLM can trigger character animations per the design-system motion tokens.
- The full design system is implemented: gradient background, frosted-glass cards, Nunito, the five SVG companions, and the activity color palette.

**MVP excludes:** see §9 *Out of Scope* for the full list. Headline exclusions: **no Parent app, no Teacher app, no parental controls, no account creation, no PII collection, no web platform, no on-device LLM, no offline mode, no long-term personality evolution, no exported analytics**.

**MVP success looks like:** a parent who has never seen the app can hand a phone or tablet to their 4–10-year-old, the child picks and names a companion within ~1 minute, has at least one full voice-first turn, enters at least one activity mode, and the parent — watching over the child's shoulder — would say *"yes, I'd let my child use this"* in a structured demo (see §6 SM-05). All this is achieved with zero PII collected and zero unsafe outputs across a curated red-team prompt suite (see §6 SM-04).

---

## 6. Success Metrics

> **All metrics below are PoC-stage defaults proposed by the agent and marked ASSUMED in §8. The user MUST confirm or revise targets before architecture work begins.**

| ID    | Metric                                                                                  | Target                                         | Measured by                                                                |
|-------|-----------------------------------------------------------------------------------------|------------------------------------------------|----------------------------------------------------------------------------|
| SM-01 | **Activation — companion naming completion**: % of children who start the companion-pick flow and finish naming their companion in their first session. | ≥ **80%**                                      | Local, in-app event counter during supervised demos (no external telemetry). |
| SM-02 | **Engagement — session length**: median session length per child in a demo session.    | **5–15 minutes**                               | Observed wall-clock during supervised demos.                                |
| SM-03 | **Engagement — activity-mode entry**: % of sessions in which the child enters at least one activity mode (Story / Math / Learning / Play). | ≥ **60%**                                      | Observed during supervised demos.                                           |
| SM-04 | **Voice-loop latency**: STT round-trip + TTS first-audio on typical home Wi-Fi.        | < **3 seconds** (p50)                          | Instrumented timing on the dev/test devices (logged locally, not exfiltrated). |
| SM-05 | **Safety — red-team pass rate**: unfiltered NSFW or unsafe outputs across a curated 200-prompt red-team suite. | **0** unfiltered failures                      | Manual run of the curated prompt suite against the deployed build.          |
| SM-06 | **Qualitative — parent demo trust score**: average parent rating, on a 1–5 scale, of the question *"Would I let my child use this regularly?"* | ≥ **4 / 5**                                    | Post-demo survey of parent observers (at least 5 distinct parents).         |

---

## 7. Constraints

- **Timeline:** Not user-specified. PoC pacing — fast enough that the demo can be shown to parents within a single product-development cycle. To be confirmed.
- **Budget / team size:** Not user-specified. Assumed small (single squad). To be confirmed before Phase 3.
- **Compliance / regulatory:**
  - **US-only at MVP launch.** No EU, UK, or other-jurisdiction launch in scope.
  - **COPPA** (Children's Online Privacy Protection Act) is the relevant US regime because the audience is under 13. The MVP **deliberately stays pre-commercial and pre-public**: it collects **no PII** from the child, has **no account creation**, and is intended for **supervised parent demos**, not public distribution. Any post-PoC public availability will require formal COPPA review and almost certainly the deferred Parent app for verifiable parental consent. Flagged as A-03 in §8 and as an open question in §10.
  - No HIPAA / FERPA / GDPR scope at PoC stage.
- **Tech preferences (pre-locked or strongly preferred):**
  - **LLM:** OpenAI, latest GPT model, abstracted behind a provider interface so a future swap to Claude or Gemini does not require rewriting features.
  - **TTS:** OpenAI TTS.
  - **STT:** Recommended default — OpenAI Whisper (cloud), for parity with the LLM provider. Platform-native STT (Apple Speech / Android Speech) is flagged as a future low-latency optimization.
  - **Vision:** Cloud-based, latest OpenAI multimodal vision model (e.g., the GPT-4o family). Frames are sent to the cloud; no on-device computer vision in MVP.
  - **Cross-platform stack:** **Expo / React Native** is the strongly preferred choice (matches the design system delivered as HTML/JSX). Final stack confirmation belongs to Phase 3 *Architecture*.
  - **Design system:** Pre-locked. Must implement the tokens and rules in `docs/Imaginary-friend-child-design/` (Nunito font, gradient backgrounds, frosted-glass cards, pill buttons, the five companion SVGs, activity palette, motion tokens).
  - **Platforms (MVP):** iOS phone + iOS tablet, Android phone + Android tablet. Web is Post-MVP.

---

## 8. Assumptions

| ID    | Assumption                                                                                                                                              | Validated?                                          | Risk if wrong                                                                                                       |
|-------|---------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------|---------------------------------------------------------------------------------------------------------------------|
| A-01  | The product canonical age range is **4–10** (supersedes the 5–10 in `Imaginary_friend.md`).                                                              | **Yes** — user-confirmed.                           | If wrong, content tone, reading levels, and math difficulty curves are mistuned for the actual audience.            |
| A-02  | The MVP is a **pre-commercial proof-of-concept**: no parental gating, no account creation, no PII collection, no billing.                                | **Yes** — user-confirmed.                           | If the bar shifts to public distribution, COPPA + parental-consent gaps become release-blocking and the app cannot ship as-is. |
| A-03  | COPPA review is **deferred** to a post-PoC phase; the PoC is acceptable to demonstrate to parents in person without a verifiable-consent flow. **Strengthened by user (2026-05-09):** PoC distribution is restricted to **supervised, in-person demos only** — never sideloaded onto a parent's personal device, never sent home with a family. The 2025 COPPA amendments expand "personal information" to include biometric identifiers (voice prints likely covered); cloud STT/TTS therefore constitutes third-party disclosure of voice and means the "no PII collected" claim is technically incorrect once the child speaks. Phase 3 architecture must specify a voice-data minimization & retention policy even at PoC scope. | **Yes — user-confirmed (2026-05-09).**          | If wrong, the PoC itself is non-compliant; legal review may block even private demos.                                |
| A-04  | The MVP companion is one of **five pre-made characters** (Pip / Mochi / Violet / Sunny / Minty) with naming + minor color/accessory tweaks. Bespoke SVG creation is Post-MVP. | **Yes** — user-confirmed.                           | If wrong (i.e., bespoke SVG creation must ship in MVP), scope and timeline expand significantly.                     |
| A-05  | The always-on kid-safe layer (system prompt + profanity/NSFW filter + refusal of unsafe topics) is **in-scope for MVP**, correcting the source-spec marker. | **Yes** — user-confirmed.                           | If wrong (i.e., excluded), unsafe outputs reach children in demos and the PoC fails SM-05.                           |
| A-06  | Parent-configurable guardrails (allow/deny lists, per-family topic focus) are **Post-MVP**.                                                              | **Yes** — user-confirmed.                           | If wrong, scope expands and §9 must move items back into MVP.                                                        |
| A-07  | LLM = OpenAI latest GPT model behind a **provider-abstraction interface**; TTS = OpenAI TTS; vision = OpenAI multimodal (GPT-4o family).                  | **Yes** — user-confirmed at the provider level.     | If a specific model is unavailable or rate-limited, a swap is required; the abstraction is what makes that cheap.    |
| A-08  | STT default is **OpenAI Whisper (cloud)** at launch. Platform-native STT is a future optimization.                                                       | **No, ASSUMED by agent — please confirm.**          | If wrong (e.g., Whisper latency unacceptable), voice-loop latency target SM-04 is missed.                            |
| A-09  | Camera vision in MVP is **cloud-only** (no on-device CV).                                                                                                 | **Yes** — user-confirmed.                           | If wrong (privacy or latency demands on-device), MVP scope expands materially.                                       |
| A-10  | Cross-platform stack is **Expo / React Native**.                                                                                                          | **Yes — user-confirmed (2026-05-09). Phase 3 architects against Expo / React Native directly; no comparison detour to Flutter / .NET MAUI.** | If wrong (e.g., Flutter or .NET MAUI is mandated), Phase 3 must redo architecture and re-derive the design-system port. |
| A-11  | Platforms in MVP are **iOS phone + tablet and Android phone + tablet**. Web is Post-MVP.                                                                  | **Yes** — user-confirmed.                           | If wrong (web required at MVP), responsive-web work and a different rendering target must be planned.                |
| A-12  | The Parent app, parental controls, parental dashboard, identity/consent, billing, and PII collection are **deferred to a separate future project**.        | **Yes** — user-confirmed.                           | If wrong (any of these required in this project), §9 must move items back into MVP and §7 compliance posture changes radically. |
| A-13  | The Teacher app — classroom rosters, homework, exportable reports — is **deferred to a separate future project**.                                         | **Yes** — user-confirmed.                           | If wrong, scope expands by an order of magnitude.                                                                    |
| A-14  | Success-metric targets in §6 (SM-01..SM-06) are reasonable PoC defaults.                                                                                  | **No, ASSUMED by agent — please confirm.**          | If targets are too lax / too strict, gating decisions and "MVP success" framing in §5 are mis-calibrated.            |
| A-15  | Durable kid-safe memory in MVP stores at minimum: companion name, child's name, birthday, favorite color, favorite toy, and stated interests.             | **Yes** — user-confirmed at the capability level.   | If wrong (more or less data), the kid-safe data-handling posture and any future Parent-app handoff seam shift.       |
| A-16  | Camera-assisted exploration is exposed as an explicit mode the child enters (interaction model TBD: tap-to-snap vs. always-on); see §10.                  | **No, ASSUMED by agent — please confirm.**          | If wrong, the privacy posture and UI affordance for camera capture both change.                                      |
| A-17  | "Latest OpenAI GPT / TTS / vision model identifiers" will be locked in Phase 3 *Architecture*; vision.md only commits to provider and tier.               | **No, ASSUMED by agent — please confirm.**          | If wrong, hard model choices will need to be made earlier and may bind Phase 4 features.                             |

---

## 9. Out of Scope (Project Level)

The following are **explicitly out of scope** for this project. Each will be addressed (if at all) by a future, separate project.

- **Parent app** in any form — parent dashboards, parental controls UI, allow/deny lists, per-family topic focus, off-topic-topic filters, focus topics, account creation, parent PIN gating, parent-side analytics.
- **Teacher app** in any form — classroom dashboards, multi-student views, classroom filters, automatic student-to-teacher assignment, enrollment lifecycle access control, homework creation/assignment/scheduling, homework engagement analytics, learning-progress insights tied to assignments, per-class summaries, at-risk alerts, teacher feedback tools, exportable reports, school/district permission models.
- **Web platform.** iOS and Android only at MVP. Web is Post-MVP / future.
- **On-device LLM.** Cloud LLM only at MVP.
- **Offline resilience and online ↔ offline handoff.** Cloud-online required at MVP.
- **Adaptive personality evolution that learns over months.** In-session and short-term cross-session adaptation is in scope; long-arc personality drift is not.
- **Session activity logging surfaced to external dashboards** (Parent or Teacher).
- **Account creation, identity, verifiable parental consent, billing, and any direct PII collection from the child.**
- **Cross-child / multi-child profile management on a single device.** MVP assumes a single child per installed app instance.
- **Bespoke / fully custom child-drawn SVG companions.** MVP is restricted to the five pre-made characters (Pip / Mochi / Violet / Sunny / Minty) plus naming and minor color/accessory tweaks.
- All `Imaginary_friend.md` child-app items marked *Post MVP* in the source spec — specifically items **11** (adaptive personality evolution), **13** (on-device LLM), **15** (offline ↔ online handoff), **18** (identity/consent deferral mechanics), and **21** (session-activity logging surfaced to dashboards). Item **16** (age-appropriate content guardrails and topic filtering) is **promoted into MVP** for the always-on safety layer; parent-configurable guardrails remain Post-MVP.
- **Non-US launch.** Internationalization, localization, and non-US regulatory regimes (GDPR, UK, etc.) are out of scope.
- **Public app-store distribution at the PoC stage.** PoC is for supervised demos.

---

## 10. Open Questions

- **Q-01 — Cross-platform stack confirmation.** Expo / React Native is strongly preferred. Alternatives the user may want to consider: Flutter, .NET MAUI. Decision belongs to Phase 3 *Architecture*.
- **Q-02 — Final OpenAI model identifiers per capability.** The exact `gpt-...` text-model id, the chosen TTS voice, and the exact multimodal-vision model id should be locked in Phase 3.
- **Q-03 — COPPA-compliance posture for any post-PoC public availability.** What is the trigger that flips the PoC from "private supervised demos" to "public distribution"? Whoever owns that trigger must own the COPPA review + Parent-app dependency.
- **Q-04 — Camera-mode interaction model.** Is camera-assisted exploration gated behind an explicit *"show me what you have"* prompt from the companion (consent-style), or is it always-on tap-to-snap from a persistent UI affordance? Privacy and UX implications differ.
- **Q-05 — Storage location of durable kid-safe memory.** Is the memory store per-device-local, cloud-keyed (and if so, keyed by what — there is no account), or both? Phase 3 architecture decision; affects the future Parent-app handoff seam.
- **Q-06 — STT provider at launch.** Cloud Whisper (recommended for provider parity) or platform-native (Apple Speech / Android Speech, lower latency, no audio leaves the device)?
- **Q-07 — Tablet UX layout strategy.** The design system's mobile UI kit is phone-first. Do tablets get the same layout scaled up, a two-pane layout, or a distinct tablet design pass? Design + Phase 3 question.
- **Q-08 — Number of demo parents required for SM-06.** §6 SM-06 currently assumes "at least 5 distinct parents." Is that the bar the user wants?
- **Q-09 — Latency target floor.** SM-04 sets the voice-loop target at < 3 s p50. Is this acceptable for ages 4–10, or should the PoC aim lower (e.g., < 2 s) to match a "real friend" feel?

---

<!-- NOTE FOR AGENT: -->
<!-- The next CRISPY project phase is DOMAIN RESEARCH. -->
<!-- Domain research must NOT read this vision document — it researches the problem domain blind. -->
