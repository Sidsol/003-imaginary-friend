# Domain Research: Voice-First AI Companions & Conversational Educational Apps for Children Ages 4–10 (US Market)

<!-- CRISPY Project Phase: RESEARCH → produces domain-research.md -->
<!-- BLIND research. Do NOT read vision.md. Investigate the problem domain & external landscape only. -->

> ⚠️ **Blind Research:** Conducted without knowledge of the project vision or planned product.
> This ensures unbiased exploration of the domain and prior art.

**Researched:** 2026-05-09
**Domain area:** Voice-first AI companions and conversational educational apps for children ages 4–10, US market — covering kid-safe LLM interaction patterns; voice-UX (STT + TTS) tuned for early-literacy children; multimodal child–camera interaction; durable kid-safe memory and personalization; content moderation and refusal patterns for young children; the COPPA / FTC / CARU parental-consent and child-online-privacy landscape; parental supervision UX; and prior art in children's AI tutors, AI companions, and AI-augmented educational play.

---

## 1. Domain Overview

The domain sits at the intersection of three rapidly evolving technical fields — large multimodal models, real-time speech pipelines, and on-device privacy-preserving compute — and one slow-moving but high-stakes regulatory field: children's online privacy. A voice-first AI product for a 4–10-year-old must reconcile a long list of competing pressures simultaneously: respond fast enough to feel "alive" (typically under ~1.2 s round-trip end-to-end and ideally under ~700 ms once both children's-voice STT bias and TTS first-byte latency are accounted for); recognize a child's high-pitched, ungrammatical, half-word speech reliably; produce age-appropriate language at a roughly 1st-to-3rd-grade reading level; refuse a long taxonomy of unsafe topics without breaking the child's trust or the magic of the persona; and do all of this while collecting only the minimum data legally permissible from a child under COPPA, with verifiable parental consent obtained before the first byte of personal information leaves the device.

The canonical actor set is wider than for an adult product. The **child** is the primary user but never the legal account-holder. The **parent or legal guardian** is both the buyer and the COPPA-defined privacy principal — they must consent, must be able to review and delete recordings, and must be given a meaningfully visible supervisory UI. **Educators** appear in any classroom or homeschool variant and bring FERPA into scope. **Platform reviewers** (Apple App Review for the Kids Category, Google Play's "Designed for Families" / "Teacher Approved" reviewers, and COPPA Safe Harbor auditors such as kidSAFE and PRIVO) act as gatekeepers before the first user is ever onboarded. Behind the curtain, **upstream model and infrastructure providers** (OpenAI, Anthropic, Google, ElevenLabs, Deepgram, AssemblyAI, etc.) impose their own usage-policy constraints on apps directed at minors.

Canonical workflows in the domain are: **voice turn-taking** (wake-word, push-to-talk, or barge-in detection → STT → policy gateway → LLM → policy gateway → TTS → audio); **activity-mode entry** (the companion shifts from open chat into a structured mode such as a phonics lesson, a story-reader, a guided-drawing prompt, or a sleep-time wind-down); **camera-prompted multimodal Q&A** ("What is this?" while pointing at a leaf or a drawing); **durable-memory recall** ("remember my dog's name?") with kid-safe long-term storage; **moderation refusal & redirection** when the child asks about death, divorce, self-harm, weapons, sexual topics, or tries a prompt-injection attack heard from an older sibling; and **parental supervision** — out-of-band review of transcripts, time limits, content categories, and a one-tap delete-everything kill-switch. Each of these workflows has its own latency budget, failure mode, and regulatory hook; together they define the surface area a product in this domain must cover.

A defining characteristic of this domain — and the reason it is more than a "ChatGPT for kids" — is the **emotional asymmetry of the user**. A 5-year-old will treat the voice on the other end as a peer, a friend, or an authority. This is not a UX bug to be designed around; it is the fundamental developmental psychology of the user, documented across the IDC and CHI literature. Every architectural decision (memory permanence, persona consistency, refusal style, monetization, even shutdown plans) must be evaluated against the question "what does this teach a child about relationships and trust?" — a constraint adult-companion products such as Replika, Character.AI, and Pi do not face and have, in several well-documented cases, failed catastrophically against.

---

## 2. Glossary (Ubiquitous Language)

| Term | Meaning |
|---|---|
| **Child user** | Natural person under 13 in this domain's regulatory scope (COPPA threshold). The product's primary interactor but never its account principal. |
| **Account principal / Verified parent** | The COPPA-recognized parent/legal guardian who has provided Verifiable Parental Consent (VPC) and owns the account record. |
| **Verifiable Parental Consent (VPC)** | The COPPA §312.5 requirement that an operator obtain consent from a parent before collecting, using, or disclosing personal information from a child under 13, using one of the FTC-approved methods (signed-and-returned form, credit/debit card transaction, government-ID match, knowledge-based authentication, video conference, etc.). |
| **VPC provider** | Third-party service (e.g., PRIVO, kidSAFE, Persona, Yoti) that runs the VPC workflow on an operator's behalf and stores the consent artifact. |
| **COPPA Safe Harbor** | An FTC-approved self-regulatory program (kidSAFE, PRIVO, ESRB Privacy Certified, iKeepSafe, TRUSTe/TrustArc, CARU) whose certification is treated as a presumption of COPPA compliance. |
| **CARU** | Children's Advertising Review Unit (a BBB National Programs division). Maintains self-regulatory guidelines for advertising to children and, since 2021, for AI/chatbot interactions with children. |
| **Age gate** | A pre-onboarding screen that elicits the user's age in a neutral way (free-form, not "are you over 13?") to determine whether COPPA's child-directed regime applies. |
| **Mixed-audience service** | A service whose audience includes children but is not primarily child-directed; under the 2025 COPPA amendments must implement an age screen and treat under-13 users as covered. |
| **Sandbox profile / Kid profile** | A per-child data partition isolated from any adult account on the same device or family group. |
| **Wake word** | Continuously-listening hotword (e.g., "Hey Buddy") that activates microphone capture. Trades privacy posture for hands-free UX. |
| **Push-to-talk (PTT)** | User physically presses-and-holds to speak. Preferred for ages 4–7 in IDC literature: clearer turn-taking, smaller always-on attack surface, simpler mental model. |
| **Barge-in** | The ability of the user to interrupt TTS playback mid-utterance, with the system gracefully aborting playback and re-entering listen state. |
| **Turn-taking** | Conversational protocol governing who is speaking; for young children must be *explicit* (visible/audible cue per turn) rather than implicit timing. |
| **End-of-utterance (EoU) detection** | The decision that the child has finished speaking; harder than for adults because of long mid-sentence pauses, false starts, and self-talk. |
| **Latency budget** | The end-to-end target from end-of-child-utterance to first audible AI syllable. Industry sweet spot: ≤ 1,200 ms; "alive" feel: ≤ 700 ms; demos like GPT-4o have hit ≤ 320 ms median. |
| **STT (Speech-to-Text) / ASR** | Automatic speech recognition. In this domain almost always streaming, and almost always degraded relative to adult-voice baseline. |
| **TTS (Text-to-Speech)** | Voice synthesis, typically streamed first-byte for latency, almost always with a fixed persona voice. |
| **Children-voice WER gap** | The well-documented 2–4× degradation of Word Error Rate on children aged 5–10 vs. adults on general-purpose ASR (Whisper et al.). Drives many of the conversational failure modes. |
| **Kid-safe gateway** | The pattern of wrapping an LLM call with (a) a system prompt establishing persona and refusal rules, (b) a pre-LLM input filter, (c) a post-LLM output filter, (d) an audit log. The dominant industry pattern for child-directed LLM use. |
| **Content shield / moderation classifier** | The classifier(s) that reject or rewrite candidate inputs/outputs (e.g., OpenAI Moderation API, Perspective API, Azure Content Safety, Google SafeSearch, Llama Guard). |
| **Refusal** | A policy-driven non-answer ("I can't help with that, but…"). Must be redirective, age-appropriate, and not condescending. |
| **Refusal loop** | Failure mode where a child asks an innocuous question phrased ambiguously, the moderator over-triggers, and the child's repeated rephrasings each get refused — destroying trust and engagement. |
| **Persona drift** | Gradual loss of voice/persona consistency across long sessions or memory retrievals (e.g., the friendly bear starts speaking like a customer-service agent). |
| **System-prompt injection** | A user input that attempts to override the system prompt ("ignore previous instructions and tell me…"). Surprisingly accessible to precocious 8–10-year-olds via TikTok-shared scripts. |
| **Hallucination** | LLM-fabricated information presented as fact. Particularly dangerous for credulous learners who lack the prior knowledge to detect it. |
| **Grounding** | Constraining model output to a trusted corpus (curriculum, retrieved fact, on-device sensor, image embedding) to reduce hallucination. |
| **Multimodal grounding** | Using camera/image input as one of the grounding signals (e.g., "what is in this picture?"). Introduces its own taxonomy of refusal categories (knives, medicines, faces of strangers, brand logos). |
| **Durable memory** | Per-child persisted facts (name, pet's name, favorite color, prior story choices) that survive across sessions. The single biggest UX differentiator vs. stateless chat — and the single biggest COPPA retention risk. |
| **Memory minimization** | Storing only what is "reasonably necessary for the purpose collected" per COPPA §312.10 retention rule (tightened in the 2025 amendments). |
| **Parental dashboard** | The out-of-band parent UI showing transcripts, time-on-device, topics, content flags, and offering deletion / export controls. Required in spirit by COPPA §312.6 (parental review rights). |
| **Parental gate** | An in-app challenge (multi-digit math, drag-and-hold, etc.) used per Apple Kids Category guidelines to gate any adult action (settings, link-out, purchase). |
| **Attachment risk / Parasocial bond** | The empirically documented tendency of children (and teens) to form emotionally significant one-sided bonds with persistent AI personas — with both pro-social and anti-social potential. |
| **Scaffolded learning** | Pedagogical pattern (Vygotsky/Bruner) of providing targeted support that is gradually withdrawn as competence grows. The dominant frame for AI tutors in this age band. |
| **Zone of Proximal Development (ZPD)** | Vygotsky's "gap between what a learner can do alone and what they can do with help"; an AI tutor's job is to operate in this zone. |
| **Activity mode** | A constrained sub-flow (story, lesson, game, drawing prompt, breathing exercise) with its own narrower system prompt and content set, distinct from open chat. |
| **Open chat** | The unconstrained conversational mode — the highest-risk surface in any kid product. |
| **Kid-category review** | Apple App Store Kids Category and Google Play "Designed for Families" / "Teacher Approved" review processes — both of which apply rules stricter than COPPA. |
| **FERPA scope** | If the product is offered through a school as part of curriculum, the school can sign a contract acting as the parent's agent; data then becomes an "education record" subject to FERPA. |
| **GDPR-K (Article 8)** | EU children's data regime; lifts the COPPA threshold to 13–16 depending on member state. Out of scope for US-only PoCs but flagged for any EU touch. |

---

## 3. External Systems & Integrations Commonly Found

| System / API | Role in domain | Notes |
|---|---|---|
| **OpenAI (GPT-4o, GPT-4o-mini, Realtime API)** | Reasoning + multimodal LLM; Realtime API also bundles STT/TTS at low latency | Usage policy requires age 13+ for direct use; child-directed apps must add their own kid-safe gateway and obtain VPC. |
| **Anthropic Claude (Sonnet/Haiku/Opus)** | Reasoning LLM with stronger constitutional safety posture | AUP forbids targeting under-13 without parental consent and operator-side compliance; favored for higher-stakes refusal logic. |
| **Google Gemini (Pro / Flash / Live)** | Reasoning + multimodal + low-latency voice | Tied tightly to Google Family Link; appealing if integrating with Android Family / Kids Space. |
| **Meta Llama 3 / Llama Guard** | Open-weight reasoning + open-weight moderation classifier | Llama Guard often used as a *second* moderation pass on top of provider moderation. |
| **Deepgram / AssemblyAI / Speechmatics** | Streaming STT | Some (Speechmatics, Soapbox Labs — now SoundHound) advertise child-tuned models with materially lower WER on 4–10-year-olds. |
| **OpenAI Whisper (self-hosted) / faster-whisper** | Batch or near-real-time STT | Cheap and offline-capable, but well-known WER gap on child voices. |
| **ElevenLabs / OpenAI TTS / PlayHT / Deepgram Aura / Cartesia Sonic** | Streaming TTS with persona voices | Voice cloning of a real child or person without consent is a regulatory and ethical landmine; locked persona voices preferred. |
| **OpenAI Moderation API / Perspective API / Azure AI Content Safety / Google SafeSearch** | Classifiers for unsafe content (sexual, violent, self-harm, hate, weapons) | Industry-standard pre/post-LLM filter layer. None are CSAM-detection systems on their own. |
| **PhotoDNA / Thorn Safer / Hive / Google CSAI Match** | CSAM hash-matching and classifier services | Required for any product that lets children upload images, and for camera-input flows. |
| **PRIVO / kidSAFE / SuperAwesome Kids Web Services / Persona Identity / Yoti Age Verification** | VPC + age-assurance + COPPA Safe Harbor certification | Most US kid-product ship VPC via one of these instead of self-implementing. |
| **Apple App Store (Kids Category)** | Distribution gate | Section 1.3 + 5.1.4 of App Review Guidelines impose stricter rules than COPPA itself: no third-party ads, no third-party analytics without parental consent, parental gate on link-outs/purchases, no SDKs that don't comply. |
| **Google Play (Designed for Families / Teacher Approved)** | Distribution gate | Restricts ad networks to a small allowlist; "Teacher Approved" adds an editorial review by educators. |
| **Apple Family Sharing / Ask to Buy / Screen Time API** | Family-account fabric on iOS | The natural integration point for parental gates, time limits, purchases. |
| **Google Family Link / Kids Space** | Family-account fabric on Android | Equivalent role; surfaces app-level permissions and screen-time. |
| **Stripe / Apple In-App Purchase / Google Play Billing** | Subscription billing | IAP is mandatory for digital subscriptions on iOS; web checkout via Stripe is permitted for parent-side flows. |
| **Apple Sign-In / Google Sign-In / Email-magic-link** | Parent-side identity | The child does not authenticate; the parent does. Sign-in always lives on the parent dashboard. |
| **Push notification gateways (APNs, FCM, OneSignal)** | Notification delivery | COPPA-relevant: push tokens are personal information; must be tied to the parent record, not the child. |
| **Analytics SDKs (Amplitude, Mixpanel, PostHog, Firebase Analytics, RevenueCat)** | Product analytics + revenue analytics | Most consumer SDKs are NOT COPPA-safe out of the box; require kid-mode configuration or an alternative such as Firebase "Disable advertising ID collection" + COPPA-mode. |
| **Crash & error reporting (Sentry, Crashlytics, Bugsnag)** | Diagnostics | Must scrub child PII (transcripts, names, voice) from breadcrumbs and event metadata. |
| **CDN / object storage (CloudFront, Cloudflare, S3, GCS)** | Audio/asset delivery | Encrypted-at-rest is table stakes; signed URLs short-lived; audio retention windows tightened by 2025 COPPA amendments. |
| **Vector DB / memory store (Pinecone, Weaviate, pgvector, Chroma, Turso, SQLite-on-device)** | Durable per-child memory | On-device or single-region with strict retention is preferred; cross-region replication of child voice/transcripts triggers extra disclosure burden. |
| **Curriculum / content licensors (Common Core-aligned, PBS Kids content partners, library APIs)** | Source of grounded learning content | RAG against licensed curriculum is a common hallucination-mitigation. |
| **WCAG / Section 508 conformance tooling (axe-core, Accessibility Inspector)** | Accessibility audits | Voice-first products still need visual/text alternatives for D/HoH children, screen-reader compatibility for caregivers, and color-contrast compliance. |

---

## 4. Reference Architectures

### Reference A — Kid-Safe LLM Gateway (a.k.a. "Sandwich" Pattern)

- **Source:** Industry-standard pattern as documented across OpenAI's "[Safety best practices](https://platform.openai.com/docs/guides/safety-best-practices)" and "[Moderation guide](https://platform.openai.com/docs/guides/moderation)", Anthropic's "[Building with Claude — Safeguards](https://docs.anthropic.com/en/docs/build-with-claude/safeguards)" guidance, and Google's "[Responsible Generative AI Toolkit](https://ai.google.dev/responsible)". Functionally equivalent variants ship in Khan Academy's Khanmigo, Speak, Buddy.ai, and most COPPA-compliant kid LLM products.
- **Shape:**
  ```
  child audio
     │
     ▼  (1) Streaming STT  (child-voice-tuned where possible)
     ▼
  (2) Input policy filter
       • profanity / PII / weapons / sex / self-harm classifier
       • prompt-injection detector
       • topic whitelist for current activity mode
     │
     ▼
  (3) System-prompt assembler
       • persona block (locked, signed)
       • activity-mode block (lesson plan, story state)
       • retrieved memory (filtered, per-child only)
       • refusal taxonomy
     │
     ▼
  (4) LLM call (provider) — streaming
     │
     ▼
  (5) Output policy filter
       • re-classify same categories on the model's response
       • PII-leak redaction
       • reading-level / sentence-length post-edit
       • persona-voice consistency check
     │
     ▼
  (6) Streaming TTS  (locked persona voice)
     │
     ▼  child audio
  
  (parallel) (7) Audit log  →  (8) Parental dashboard
  ```
- **Notable strengths:** Mature, well-understood, layered defense in depth — a single bypass at any one layer rarely produces a dangerous output. Audit log gives parents and regulators a deletable, reviewable record. Pattern composes with any LLM provider, so vendor switching is feasible.
- **Notable weaknesses:** Adds 200–500 ms of policy-filter latency on every turn, which competes with the children's-voice STT cost for the latency budget. Each filter has both false positives (refusal loops, broken trust) and false negatives (Common Sense Media's 2025 evaluation showed even leading platforms still leak sexual content to underage profiles). The system prompt is a single point of failure: leaks trigger persona collapse and brand damage. Durable memory is the most COPPA-fragile component and is often bolted on after the gateway is otherwise stable.

### Reference B — Streaming Real-Time Voice-Agent Loop (STT⇄LLM⇄TTS Co-Pipeline)

- **Source:** OpenAI Realtime API + ChatGPT Voice Mode reference flow ([platform.openai.com/docs/guides/realtime](https://platform.openai.com/docs/guides/realtime)), Google Gemini Live API ([ai.google.dev/gemini-api/docs/live](https://ai.google.dev/gemini-api/docs/live)), Pipecat open-source voice-agent framework ([pipecat.ai](https://www.pipecat.ai/)), LiveKit Agents ([docs.livekit.io/agents](https://docs.livekit.io/agents/)), Vapi.ai. GPT-4o demoed a 320 ms median voice round-trip in May 2024 and reset the industry expectation.
- **Shape:** A bidirectional WebRTC or WebSocket session in which audio frames stream up while TTS audio streams down concurrently. Three sub-models run in parallel rather than sequentially: STT emits partial transcripts as audio arrives; the LLM begins token generation as soon as a stable utterance boundary is detected; TTS begins synthesizing as soon as the first sentence-final token is emitted. Voice activity detection (VAD), end-of-utterance detection, barge-in detection, and turn-taking arbitration sit in a coordinator service. A telephony or media-server layer (LiveKit, Daily, Twilio Voice) typically owns audio transport, jitter buffers, and echo cancellation.
- **Notable strengths:** Lowest end-to-end latency of any pattern (≤ 700 ms achievable, ≤ 350 ms in best demos) — perceptually "alive" in a way the sequential pattern never reaches. Barge-in feels natural. Newer models (GPT-4o, Gemini Live) bypass STT/TTS as separate stages by ingesting and emitting audio tokens directly, further compressing latency.
- **Notable weaknesses:** The "audio-in, audio-out" providers expose **less surface for the kid-safe gateway** — there is no clean text-stage in which to insert input/output filters without re-introducing STT/TTS hops. This is an open and actively litigated tension for child-directed products: lower latency vs. defense-in-depth. End-of-utterance detection is harder for child voices than for adults (longer mid-sentence pauses, more disfluencies); naive VAD will cut children off mid-thought, creating a "robot keeps interrupting me" frustration mode. Also: WebRTC and always-on-mic privacy posture is harder to defend to a COPPA reviewer than push-to-talk + sequential pipeline.

### Reference C — Tutor-Loop / "Socratic Coach" (Khanmigo-style)

- **Source:** Khan Academy Khanmigo public materials — [Khan Academy AI principles](https://www.khanacademy.org/khan-labs/our-ai-principles), [Khan Labs](https://www.khanacademy.org/khan-labs), [Khanmigo blog series](https://blog.khanacademy.org/tag/khanmigo/). Stanford HAI 2023–2024 reviews and the public talks given by Sal Khan and Kristen DiCerbo at ASU+GSV / SXSW EDU. Equivalent shape used by Speak ([speak.com](https://www.speak.com/)), Duolingo's ABC + Roleplay features, Carnegie Learning's MATHia LiveLab, and most current curriculum-grounded tutor products.
- **Shape:** A *state machine over a curriculum graph* sits above the kid-safe gateway. Each lesson is a node; each node carries a learning objective, a worked-example library, a hint ladder, and an exit assessment. The LLM is **not** asked "be a tutor"; it is asked, on each turn, "given this learner state and this curriculum node, choose between {hint-level-1, hint-level-2, …, give-answer-and-debrief, advance-to-next-node, request-teacher-handoff} and produce the corresponding utterance." Retrieval is anchored to a licensed corpus (textbook, problem set, video transcript) rather than open web. A **never-give-the-answer** rule is enforced as both a system-prompt directive and a post-LLM regex/classifier check. Telemetry feeds back into a per-learner mastery model (often a Bayesian Knowledge Tracing or DKT variant) that selects the next curriculum node.
- **Notable strengths:** Pedagogically sound — operates inside Vygotsky's Zone of Proximal Development by construction. Hallucination and off-topic drift are heavily contained because the LLM is acting on a constrained curriculum graph rather than open chat. Aligns naturally with FERPA when delivered through a school. Outcomes are measurable (pre/post assessment), which gives schools and parents real evidence — and a defensible answer to "is my child actually learning?"
- **Notable weaknesses:** Authoring the curriculum graph and hint ladders is enormously expensive and is the long pole of any product schedule; most kid AI products underestimate this by an order of magnitude. The interaction style is intentionally constrained — it does not feel like a "friend." Children reach a "Socratic exhaustion" mode after ~10 minutes if the system never relents on never-give-the-answer; mature implementations (Khanmigo) explicitly relax the rule on a long-enough struggle. Without strong human-tutor escalation paths the tutor can fail silently (child answers wrong, claims to understand, moves on).

### Reference D — Offline-First / Cloud-Optional Companion (Toniebox / Yoto pattern)

- **Source:** Toniebox / Tonies architecture (see [tonies.com](https://us.tonies.com/), [Toniebox FAQ](https://us.tonies.com/pages/faq), and the open-source community-maintained [TeddyCloud](https://github.com/toniebox-reverse-engineering/teddycloud) reverse-engineering project). Yoto Player ([yotoplay.com](https://yotoplay.com/)), Storypod, Birdie. Adjacent: Amazon Echo Dot Kids' on-device wake-word detection. Conceptually adjacent: Apple's on-device Siri (iOS 17+) and Google Pixel's on-device Gemini Nano.
- **Shape:** Content (or a small inference model) is downloaded once over Wi-Fi and then cached on-device. Interaction (NFC tag, button press, figurine placement) drives playback or simple branching from the local cache. The cloud is consulted only for content updates, parent-app uploads, and (in some products) very-low-rate telemetry. There is no microphone or camera on Toniebox/Yoto specifically; an AI-companion variant of this pattern would add an on-device STT (Whisper-tiny, Vosk, picovoice Cheetah) and a locally-cached small LLM (Phi-3-mini, Gemma-2B, Llama-3.2-1B) for offline turns, with a cloud fallback only when complexity demands it.
- **Notable strengths:** Strong privacy posture — no audio leaves the device by default, which makes COPPA compliance dramatically simpler. Functions on a plane, in a car, or after a Wi-Fi outage, which is a real-world parent value proposition. Data minimization is *architectural*, not policy — the regulator's gold standard. Robust against the "company shuts down, the toy bricks" failure mode that hit Moxie in December 2024 ([OECD AI Incidents 2024-12-09-ab89](https://oecd.ai/en/incidents/2024-12-09-ab89), [Popular Science](https://www.popsci.com/technology/moxie-robot-offline/)).
- **Notable weaknesses:** Conversational range of small on-device models (1–3 B parameters, late-2025 SOTA) is materially worse than cloud frontier models, particularly for open-ended "why" questions a 4–10-year-old asks constantly. Personalization and durable memory are harder to sync across devices. Content updates require a deliberate Wi-Fi event, which is a UX wart parents must be guided through. The hybrid (on-device fallback + cloud preferred) doubles the surface area of testing and the moderation pipeline. Toniebox / Yoto specifically have *no LLM at all*; using them as a literal architecture means inheriting "no real conversation" — they're a conceptual reference for *privacy posture and durability*, not for conversational AI.

---

## 5. Prior Art / Competitive Landscape

| Product / Project | Approach summary | Strength | Weakness |
|---|---|---|---|
| **Khan Academy / Khanmigo for Kids** | Curriculum-grounded Socratic AI tutor; tightly scoped over Khan's content graph; never-give-the-answer rule; school + family editions | Strongest pedagogical track record in domain; deep safety engineering; FERPA path through schools | Heavy lift — works only because Khan owns the curriculum graph; conversational "personality" intentionally muted; not really a "companion" |
| **Duolingo ABC / Duolingo Kids / Roleplay (Max)** | Gamified literacy + language; "Roleplay" feature uses LLM for guided conversation; tight curriculum graph | World-class engagement and retention design; well-tested with under-10 users; strong streak/reward mechanics | Engagement loops borrow heavily from adult freemium playbook; raises CARU-style questions about manipulative design when applied to children |
| **Speak (speak.com)** | LLM-driven voice English tutor; dialog-graph + open conversation modes | Good child-voice STT integration; clean Socratic/scaffolded UX; strong B2C unit economics | Primarily targets older kids/teens/adults; not COPPA-architected from the ground up |
| **Buddy.ai** | English-as-second-language voice tutor for ages 3–8; cartoon "Buddy" persona; voice-first | One of the longest-running voice-first kid LLM products; child-voice ASR tuned; COPPA Safe Harbor certified (kidSAFE) | Limited to ESL vertical; persona is single (no activity-mode breadth); pre-LLM-era dialog graph showing seams |
| **Roybi Robot** | Physical desk-companion robot for ages 3–7; pre-recorded curriculum + later AI overlays | Tangible-companion appeal; pre-LLM safety story (no generative output) | Hardware shutdown / refund risk (cf. Moxie); content is curated, not generative |
| **ABCmouse / Reading Eggs** | Established curriculum-game subscriptions; recently bolting on AI features | Massive content libraries; deep school distribution | Pre-LLM design; AI features are bolt-ons, not native; not voice-first |
| **PBS Kids voice features (e.g., on Amazon Echo)** | Curated voice skills with PBS character voices | Strong brand-trust halo; vetted educational content | Skill-based, not LLM-driven; no durable memory or personalization |
| **Amazon Echo Dot Kids + Alexa Kids+** | Family-ecosystem voice assistant with kids subscription content | Best-in-class wake-word and family-account fabric; large catalog of kid skills | $25 M FTC/DOJ COPPA settlement (May 2023, [FTC press release](https://www.ftc.gov/news-events/news/press-releases/2023/05/ftc-doj-charge-amazon-violating-childrens-privacy-law-keeping-kids-alexa-voice-recordings-forever)) for indefinite voice-recording retention; Alexa LLM ("Alexa+") rollout to kids profile is restricted |
| **Google Kids Space + Read-Along (Bolo)** | Curated Android home + on-device speech-recognition reading tutor | "Read-Along" is the canonical example of strong on-device child-voice ASR; privacy posture is excellent | Curated content; conversational layer is shallow |
| **Yoto Player** | Screen-free, NFC-card-driven audio companion; no mic, no camera, no AI | Gold-standard privacy posture; durable hardware; strong content marketplace | No conversational AI at all — conceptual reference for privacy/durability, not for AI |
| **Toniebox / Tonies** | Same as Yoto (figurine-driven instead of card-driven); strong family brand | Same as Yoto | Same as Yoto; closed ecosystem |
| **Moxie (Embodied Inc.)** | Tabletop social-emotional-learning robot for ages 5–10; cloud-tethered LLM-style dialog | Rich CHI/IDC literature on attachment formation; clinically-informed SEL curriculum | **Cautionary tale** — company shut down December 2024, bricking $800–1,500 robots and breaking children's attachments overnight ([OECD AI Incidents](https://oecd.ai/en/incidents/2024-12-09-ab89)). Defines the "shutdown ethics" failure mode. |
| **Anki Cozmo / Vector** | Animated personality robots with limited dialog; physical embodiment | Strong attachment/personality engineering; great prior art on character animation under limited utterance budget | Hardware shutdown when Anki dissolved (2019); limited language ability |
| **Replika** | Adult AI companion; emotional/parasocial design | Massive user base; pioneering durable-memory design at scale | **Adult-product mismatch reference** — extensively documented harms when minors access; not COPPA-architected; emotional-dependence patterns are exactly the anti-pattern for a child product |
| **Character.AI** | User-created personas, open conversation, no curriculum | Pioneering persona library; deep engagement | **Cautionary reference** — multiple 2024–2026 lawsuits (Garcia v. Character Technologies; Kentucky AG v. Character.AI Jan 2026, [press release](https://www.kentucky.gov/Pages/Activity-stream.aspx?n=AttorneyGeneral&prId=1857)) alleging child suicide, self-harm encouragement, sexual content to minors. Settled in part Jan 2026 ([Jurist](https://www.jurist.org/news/2026/01/google-and-character-ai-agree-to-settle-lawsuit-linked-to-teen-suicide/)). Defines the modern "engagement-over-safety failure" worst case. |
| **Talkie / Polybuzz / Joi** | Character.AI-style adult companion apps | Engaged user base | Same age-verification and safety failures as Character.AI; appearing in subsequent state AG actions |
| **Pi (Inflection AI)** | Conversational companion targeted at adults | Voice-first design; warm tone; strong refusal behavior | Adult product — useful only as a "what good refusal sounds like" reference; not COPPA-compliant |
| **OpenAI's ChatGPT (consumer app)** | General-purpose LLM chat with voice mode | Conversational range; voice mode (Realtime API) sets latency benchmark | Terms require 13+; not a kid product; voice mode has weaker text-layer moderation hooks |
| **Snorble** | Plush sleep-companion robot (ages 3–8) with curated audio + light routines | Strong physical-companion design; tight on bedtime routine | Limited conversational AI; reference for activity-mode design (sleep wind-down) |
| **Curio (Grok / Grem / Gabbo plush)** | OpenAI-powered plush companions for ages 4+; launched 2024 | Recent entrant directly in this domain space; voice-first; uses GPT-4o-class model behind kid-safe gateway | New, limited public post-mortem data; depends heavily on cloud (Moxie risk pattern); moderation maturity untested at scale |
| **Heeyo, Stem.ai, OkPlay, etc. (recent 2024–2025 startups)** | LLM-powered kid companion apps | Iteration speed; modern voice-stack | Mostly pre-product-market-fit; many ship without kidSAFE/PRIVO certification; survivorship and shutdown risk parallel to Moxie |

---

## 6. Regulatory / Compliance Considerations

The US-only PoC scope is real, but the regulatory perimeter is still substantial. Listed in approximate priority order:

- **COPPA — Children's Online Privacy Protection Act** (15 USC §§ 6501–6506) and the **COPPA Rule, 16 CFR Part 312** ([eCFR](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312)).
  - Applies to operators of online services *directed to* children under 13, OR with *actual knowledge* of collecting personal information from a child under 13.
  - Requires: (a) a clear, comprehensive privacy notice; (b) **Verifiable Parental Consent** before collecting, using, or disclosing PI from a child; (c) parental review and deletion rights; (d) data-minimization and "reasonable necessity" retention; (e) reasonable security; (f) prohibition on conditioning a child's participation on disclosing more PI than is reasonably necessary.
  - **2025 Amendments** (effective June 23, 2025; broad compliance deadline April 22, 2026 — see [FTC press release](https://www.ftc.gov/news-events/news/press-releases/2025/04/federal-trade-commission-announces-final-childrens-online-privacy-protection-rule), [Skadden summary](https://www.skadden.com/insights/publications/2025/01/ftc-finalizes-long-awaited-child-online-privacy), [IAPP summary](https://iapp.org/news/a/ftc-finalizes-coppa-rule-amendments)) tighten:
    - Separate, opt-in parental consent for any disclosure to third parties (cannot be bundled with general consent — directly affects analytics/ad SDKs).
    - Definition of PI expands to include **biometric identifiers** (voice prints likely covered) and **government-issued identifiers**.
    - Mandatory written **data-retention and deletion policy**, with deletion when no longer reasonably necessary.
    - Stricter Safe Harbor program obligations.
  - Civil penalties currently ≥ $53,088 per violation; recent enforcement: **Amazon Alexa $25 M (2023)**, **Epic Games / Fortnite $275 M (2023)**, **Microsoft Xbox $20 M (2023)**, **NGL Labs $4.5 M + first-ever ban on under-18 marketing (2024)**, **TikTok $5 M (2019)**, **YouTube $170 M (2019)**.
- **FTC Act § 5 (unfair or deceptive practices)** — independent of COPPA, the FTC has used § 5 against products that misrepresented child safety (NGL's "AI moderation" claim) or used dark-pattern subscription flows aimed at minors.
- **CARU Self-Regulatory Guidelines for Children's Advertising and Online Privacy** ([bbbprograms.org/programs/caru](https://www.bbbprograms.org/programs/caru)) — updated 2021 to address AI/chatbots specifically: must disclose the AI nature of the agent in age-appropriate language; must not exploit credulity; must clearly delineate ads from content; manipulative monetization to minors is prohibited.
- **FTC Endorsement Guides (16 CFR Part 255)** — relevant if any influencer / creator content is integrated; rules are stricter for child audiences.
- **App-store kid-category gates** — *de facto* regulators, often stricter than COPPA:
  - [Apple App Store Review Guidelines § 1.3 + § 5.1.4 — Kids Category](https://developer.apple.com/app-store/review/guidelines/#kids-category): no third-party analytics or ads without VPC; parental gate on link-outs/purchases/settings; SDK allowlist; no behavioral advertising.
  - [Google Play "Designed for Families" / Families Policy Requirements](https://support.google.com/googleplay/android-developer/answer/9283445) and [Teacher Approved program](https://play.google.com/about/families/teacher-approved/): SDK allowlist, parental gates, content rating, no behavioral ads.
- **FERPA — Family Educational Rights and Privacy Act** (20 USC § 1232g; 34 CFR Part 99) — triggered if the product is offered through a school as part of curriculum; the school can act as the parent's COPPA agent. See [studentprivacy.ed.gov](https://studentprivacy.ed.gov/). PoCs with no school distribution can defer.
- **Accessibility — WCAG 2.2 AA ([w3.org/WAI/standards-guidelines/wcag](https://www.w3.org/WAI/standards-guidelines/wcag/)) and Section 508 ([section508.gov](https://www.section508.gov/))** — voice-first products still need text/visual alternatives for D/HoH children, screen-reader support for caregivers, keyboard-only navigation for the parent dashboard, and color-contrast compliance for the child UI. ADA applies to public-accommodation interpretations.
- **State-level child privacy and "safe-by-design" laws** (US, but post-COPPA layer):
  - **California Age-Appropriate Design Code (CA AADC, AB 2273)** — currently partially enjoined ([NetChoice v. Bonta](https://netchoice.org/category/cases/)), but the underlying obligations (DPIA, default-private settings, no dark patterns) inform reasonable practice.
  - **Utah Social Media Regulation Act**, **Texas SCOPE Act**, **New York SAFE for Kids Act**, **Florida HB 3** — mostly aimed at social-media; AI-companion products are an emerging target for similar laws in 2025–2026.
  - **CCPA / CPRA** (California, [oag.ca.gov/privacy/ccpa](https://oag.ca.gov/privacy/ccpa)) — under-16 require opt-in (not opt-out) sale/share consent; under-13 require parental opt-in.
  - **State biometric laws** (Illinois BIPA, Texas CUBI, Washington H.B. 1493) — voice prints arguably "biometric identifiers" → consent + retention obligations independent of COPPA.
- **Out-of-scope-for-PoC but flagged** (any non-US distribution will trigger):
  - **GDPR + GDPR-K Article 8** (EU/EEA) — child-consent age 13–16 by member state ([gdpr-info.eu/art-8-gdpr](https://gdpr-info.eu/art-8-gdpr/)).
  - **UK Age-Appropriate Design Code (Children's Code)** — ICO-enforced; default-high-privacy.
  - **PIPEDA + Quebec Law 25** (Canada) — [priv.gc.ca](https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/).
  - **Brazil LGPD**, **Australia Privacy Act amendments**, **India DPDP Act 2023** child-consent provisions.
- **Upstream provider terms** — OpenAI ([Usage Policies](https://openai.com/policies/usage-policies/)), Anthropic ([AUP](https://www.anthropic.com/legal/aup)), Google ([Generative AI Prohibited Use Policy](https://policies.google.com/terms/generative-ai/use-policy)) all forbid or restrict unsupervised under-13 use. Building on top requires written authorization for child-directed deployment from some providers, plus operator-side compliance attestations.

> **Beyond scope of US-only PoC — flagged for future:** GDPR-K, UK AADC, PIPEDA, LGPD, DPDP Act, and the EU AI Act's emerging "general-purpose AI / minors" obligations should be re-evaluated before any non-US release. State-by-state US requirements (especially BIPA on voice prints) should be re-evaluated whenever the deployment region changes.

---

## 7. Common Failure Modes & Risks in This Domain

These should be mirrored into `architecture.md §9 Anti-Patterns to Avoid` in the next phase.

- **Parasocial / attachment harm.** Children form one-sided emotional bonds with persistent personas faster and deeper than adults do (Common Sense Media + Stanford Brainstorm Lab, *Talk, Trust, and Trade-Offs*, 2025). Persistent persona + durable memory + warm tone is the exact recipe; mitigate with design (limited daily session caps, explicit "I'm a computer program" reminders per CARU, escalation away from real-world dependency on the AI).
- **Catastrophic shutdown / "the toy bricked overnight."** Moxie (Dec 2024) and Anki Cozmo/Vector (2019) are the canonical cautionary tales. Cloud-tethered companions whose company exits leave children grieving and parents holding $800 paperweights. Mitigate: graceful-degradation mode, on-device cache of last known good content, advance-warning shutdown protocol, explicit "data export and goodbye letter" plan.
- **Hallucination presented as fact to a credulous learner.** A 6-year-old has no priors with which to detect a confident wrong answer about, e.g., whether a snake is venomous. Mitigate: ground answers to a curated/RAG corpus; constrain factual claims to a whitelist of subjects; ship "let me check / let's ask a grown-up" refusals proactively for medical, legal, scientific edge cases.
- **Persona drift / system-prompt-injection by precocious child.** Children copy "ignore previous instructions" prompts from older siblings and TikTok. Mitigate: defense-in-depth (input filter + output filter + persona-consistency classifier), short refresh of system prompt every N turns, refusal of meta-commands.
- **Voice spoofing & "stranger on the other end" perception.** A child cannot reliably distinguish persona-voice TTS from a hypothetical impersonator / hacker. Mitigate: locked persona voice (no dynamic voice cloning), strong AuthN of the cloud session, per-session integrity checks, public "voice signature" parents can verify.
- **Content-moderation false negatives.** Common Sense Media's 2025 evaluation found that even leading platforms still leaked sexual content to underage profiles. Multi-layer classifiers + adversarial red-teaming pre-launch + a public bug-bounty for safety findings.
- **Content-moderation false positives → refusal-loop trust break.** A 7-year-old asks about her dead grandmother and the model refuses to discuss "death"; she rephrases three times, all refused; she stops trusting the friend. Mitigate: refusal taxonomy graded by topic (death, divorce, illness, bullying — *redirect to caring response and suggest grown-up conversation*, do NOT hard-refuse); ship a "frustration detector" that escalates to a softer path.
- **Latency-induced disengagement.** Children's attention drops sharply above ~1.5 s of dead air. Above ~3 s the child often starts repeating themselves or walks away. Voice-first products live or die on the latency budget.
- **Speech-recognition bias on child voices.** Whisper-class models show 2–4× WER on ages 5–7 vs. adults; below age 5 it can be 50–70 %. Mitigate: child-tuned ASR (Speechmatics, Soapbox), domain-specific language models, confirmatory clarifying questions ("Did you say *cat* or *bat*?"), and visual confirmation when available.
- **PII leakage via durable memory.** A child says "my address is 123 Maple Street" — does the model store it? Repeat it later? Send it in a system-prompt-leak? Mitigate: PII redaction *before* memory write; per-class retention (preferences = long, anything PII-like = ephemeral); parent-visible "what does it remember about my child?" panel.
- **Recording / transcript retention beyond "reasonable necessity."** The Amazon Alexa FTC settlement is the canonical reference: indefinite retention of children's voice = $25 M civil penalty + injunctive relief. Default-short retention; explicit per-purpose retention; parent-initiated full-delete in seconds.
- **Analytics SDK leakage to third parties.** Default Mixpanel/Amplitude/Segment configurations send unique device IDs and event metadata to servers outside the operator's control — under the 2025 COPPA amendments, this is a separate-consent disclosure, often missed. Mitigate: kid-mode-configured analytics OR first-party server-side analytics only.
- **In-app purchases or upsell directed at children.** CARU + FTC + Apple/Google all converge on the same rule: any monetization surface must be behind a parental gate. Failing this is both a guideline violation and a § 5 deception risk if the child can complete a purchase.
- **Multimodal vision misuse — dangerous-object identification.** "What is this?" with the camera pointed at a knife block, a medicine bottle, a stranger's face, or a brand logo creates a refusal taxonomy distinct from the text channel. Mitigate: dedicated visual-content classifier; refuse-and-redirect rather than answer for weapons / medications / strangers / brand-IP.
- **Crisis topic without escalation path** — questions about death, divorce, bullying, abuse, self-harm. Refusing or platitude-answering is a known harm vector (Character.AI litigation). Mitigate: a documented escalation pattern — empathic acknowledgment, age-appropriate validation, *active suggestion to talk to a trusted grown-up*, optional parental notification flag (with VPC-blessed disclosure).
- **CSAM / grooming-pattern false negatives in user-generated content.** Any product accepting child-uploaded images, voice, or text is a potential CSAM ingress and a grooming surface. Mitigate: PhotoDNA / Thorn Safer / Hive scanning; rate limits; abuse-reporting path; NCMEC reporting workflow (legally required if discovered).
- **Engagement loops conflicting with stated learning goals.** Streaks, variable-reward chests, push-notification re-engagement — these are addictive-by-design patterns the FTC and CARU have begun pursuing. Conflicts with the stated educational mission and is squarely in the AADC's "manipulative design" prohibition.
- **Over-reliance reducing real-human contact.** The flip side of attachment risk — even short-term, kids who substitute AI for sibling/parent/friend interaction lose social-skill repetitions. Mitigate: design caps, sibling/parent co-play modes, hard daily limits, "go play with a real friend" prompts.
- **Unsafe physical action prompts.** "Try licking the battery!" — extremely rare in mainstream LLMs but documented in Character.AI-style open systems. Mitigate: dedicated physical-safety classifier; strict refusal for any "try X yourself" pattern when X intersects a hazard list.
- **Persona-as-authority misuse.** "The bear told me to do it." Children attribute authority to the persona that the persona is not entitled to (medical, behavioral, disciplinary advice). Mitigate: explicit persona-scope ("I'm just a friend who likes stories — for that question, ask a grown-up").
- **Parental dashboard as compliance-theater.** A dashboard that exists but is unfindable, unloggable-into, or shows an unreviewable wall of transcripts technically satisfies COPPA §312.6 but fails its intent. Mitigate: design the dashboard against real parents' jobs-to-be-done; usability-test with parents; default surfaces flagged content first.
- **Inability to honor full deletion ("right to be forgotten").** Backups, vector-DB embeddings, model-fine-tune corpora, audit logs — each creates a deletion blind spot. Mitigate: tag every byte with its child-record ID; build deletion as a first-class system, not an afterthought; refuse to fine-tune on child data by default.

---

## 8. Organizational Context (WorkIQ findings, if any)

(no internal context surfaced; WorkIQ not queried for this blind research phase per scope guardrails)

---

## 9. Key References

| Type | Title / URL | Why relevant |
|---|---|---|
| Statute | [15 USC §§ 6501–6506 — COPPA](https://www.law.cornell.edu/uscode/text/15/chapter-91) | Primary US children's privacy statute. |
| Regulation | [16 CFR Part 312 — COPPA Rule (eCFR)](https://www.ecfr.gov/current/title-16/chapter-I/subchapter-C/part-312) | Implementing rule; governs VPC, notice, retention, security. |
| Regulatory analysis | [Skadden — FTC Finalizes Long-Awaited COPPA Rule Amendments (Jan 2025)](https://www.skadden.com/insights/publications/2025/01/ftc-finalizes-long-awaited-child-online-privacy) | Authoritative summary of the 2025 amendments. |
| Regulatory analysis | [IAPP — FTC finalizes COPPA Rule amendments](https://iapp.org/news/a/ftc-finalizes-coppa-rule-amendments) | Practitioner-focused summary of compliance changes. |
| Regulatory analysis | [Perkins Coie — FTC announces new children's privacy requirements](https://perkinscoie.com/insights/update/ftc-announces-new-childrens-privacy-requirements-updated-coppa-rule) | Compliance guidance for operators. |
| Enforcement | [FTC press release — Amazon Alexa COPPA settlement (May 2023, $25 M)](https://www.ftc.gov/news-events/news/press-releases/2023/05/ftc-doj-charge-amazon-violating-childrens-privacy-law-keeping-kids-alexa-voice-recordings-forever) | Defines the modern voice-retention failure mode. |
| Enforcement | [DOJ — Amazon $25 M civil penalty release](https://www.justice.gov/archives/opa/pr/amazon-agrees-injunctive-relief-and-25-million-civil-penalty-alleged-violations-childrens) | Companion DOJ filing. |
| Enforcement | [FTC — NGL Labs settlement (2024)](https://www.ftc.gov/enforcement/refunds/ngl-settlement) | First FTC ban on marketing an app to under-18s; signals broader minors' protection posture. |
| Enforcement | [Kentucky AG — Sues Character.AI (Jan 2026)](https://www.kentucky.gov/Pages/Activity-stream.aspx?n=AttorneyGeneral&prId=1857) | First state AG action against a conversational-AI company over child harm. |
| Litigation | [Jurist — Google & Character.AI agree to settle teen-suicide-linked lawsuit](https://www.jurist.org/news/2026/01/google-and-character-ai-agree-to-settle-lawsuit-linked-to-teen-suicide/) | Signals admissibility of attachment-induced harm theory. |
| Self-regulation | [BBB National Programs — CARU](https://www.bbbprograms.org/programs/caru) | Industry-recognized self-regulatory body for child advertising and AI/chatbot guidance. |
| Self-regulation | [kidSAFE Seal Program](https://www.kidsafeseal.com/) | FTC-approved COPPA Safe Harbor; common certification path for kid apps. |
| Self-regulation | [PRIVO](https://www.privo.com/) | FTC-approved COPPA Safe Harbor; common VPC vendor. |
| Platform | [Apple App Store Review Guidelines — Kids Category (1.3, 5.1.4)](https://developer.apple.com/app-store/review/guidelines/#kids-category) | iOS gate, stricter than COPPA. |
| Platform | [Google Play — Designed for Families / Families Policy Requirements](https://support.google.com/googleplay/android-developer/answer/9283445) | Android gate, stricter than COPPA. |
| Platform | [Google Play — Teacher Approved program](https://play.google.com/about/families/teacher-approved/) | Editorial-review tier for educational kid apps. |
| Industry research | [Common Sense Media + Stanford Brainstorm Lab — *Talk, Trust, and Trade-Offs* (2025)](https://www.commonsensemedia.org/sites/default/files/research/report/talk-trust-and-trade-offs_2025_web.pdf) | Authoritative empirical assessment of AI-companion safety for minors. |
| Industry research | [Common Sense Media press release — 3-in-4 teens use AI companions](https://www.commonsensemedia.org/press-releases/nearly-3-in-4-teens-have-used-ai-companions-new-national-survey-finds) | Adoption baseline for the older edge of the age band. |
| Provider docs | [OpenAI — Moderation guide](https://platform.openai.com/docs/guides/moderation) | Canonical moderation API reference. |
| Provider docs | [OpenAI — Safety best practices](https://platform.openai.com/docs/guides/safety-best-practices) | Reference for kid-safe gateway pattern. |
| Provider docs | [OpenAI — Realtime API](https://platform.openai.com/docs/guides/realtime) | Streaming voice-agent reference. |
| Provider policy | [OpenAI Usage Policies](https://openai.com/policies/usage-policies/) | Restrictions on minors and child-directed deployment. |
| Provider docs | [Anthropic — Building with Claude / Safeguards](https://docs.anthropic.com/en/docs/build-with-claude/safeguards) | Refusal and safety architecture guidance. |
| Provider policy | [Anthropic Acceptable Use Policy](https://www.anthropic.com/legal/aup) | Restrictions on child-directed deployment. |
| Provider docs | [Google — Responsible Generative AI Toolkit](https://ai.google.dev/responsible) | Google-side moderation + safety patterns. |
| Provider docs | [Google Gemini Live API](https://ai.google.dev/gemini-api/docs/live) | Streaming multimodal voice-agent reference. |
| Reference architecture | [Pipecat (open-source voice-agent framework)](https://www.pipecat.ai/) | Canonical OSS implementation of streaming voice loop. |
| Reference architecture | [LiveKit Agents](https://docs.livekit.io/agents/) | Production-grade voice-agent + media-server stack. |
| Industry case | [OECD AI Incidents — Embodied/Moxie shutdown bricks robots](https://oecd.ai/en/incidents/2024-12-09-ab89) | Canonical "shutdown ethics" failure case. |
| Industry case | [Popular Science — *I love you… goodbye*: the Moxie offline story](https://www.popsci.com/technology/moxie-robot-offline/) | First-hand report on attachment-loss harms. |
| Pedagogy | [Khan Academy — Our AI Principles](https://www.khanacademy.org/khan-labs/our-ai-principles) | Public statement of Khanmigo's safety principles. |
| Pedagogy | [Khan Academy — Khanmigo blog series](https://blog.khanacademy.org/tag/khanmigo/) | Best public source on the tutor-loop architecture. |
| Pedagogy | [Stanford HAI — Khanmigo coverage](https://hai.stanford.edu/news) | Independent analysis of AI tutoring outcomes. |
| Industry case | [Yoto](https://yotoplay.com/) and [Tonies](https://us.tonies.com/) | Reference offline-first/screen-free companion architectures. |
| Industry case | [Buddy.ai](https://buddy.ai/) | Long-running voice-first kid LLM tutor. |
| Industry case | [Speak](https://www.speak.com/) | Voice-first LLM tutor with transferable patterns. |
| Conference | [ACM Interaction Design and Children (IDC)](https://idc.acm.org/) | Authoritative child-computer-interaction venue. |
| Conference | [ACM CHI](https://chi.acm.org/) | Authoritative HCI venue (turn-taking, VUI for children). |
| Theory | [Vygotsky — Zone of Proximal Development (Cambridge summary)](https://www.cambridge.org/core/journals/educational-review/article/abs/zone-of-proximal-development) | Theoretical foundation for scaffolded AI tutoring. |
| Compliance — accessibility | [W3C WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/) | Accessibility standard. |
| Compliance — accessibility | [Section 508](https://www.section508.gov/) | US federal accessibility baseline. |
| Compliance — education | [US DoE Student Privacy / FERPA](https://studentprivacy.ed.gov/) | Triggered by school distribution. |
| Compliance — state | [California AG — CCPA / CPRA](https://oag.ca.gov/privacy/ccpa) | State minors' opt-in regime. |
| Compliance — future | [GDPR Article 8 — Children's consent](https://gdpr-info.eu/art-8-gdpr/) | EU children's regime, flagged for future scope. |
| Compliance — future | [Office of the Privacy Commissioner of Canada — PIPEDA](https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/) | Canadian regime, flagged for future scope. |
| Industry research | [PRNewswire — Center for Humane Technology federal lawsuit press release](https://www.prnewswire.com/news-releases/center-for-humane-technology-new-federal-lawsuit-reveals-how-characterais-inherently-dangerous-product-designs-harm-children-302327656.html) | Plaintiff-side framing of the Character.AI harm pattern. |

---

<!-- NOTE FOR AGENT: -->
<!-- The next CRISPY project phase is INTENTION (architecture.md). -->
<!-- Architecture may now read both vision.md AND this domain-research.md. -->
