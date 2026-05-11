# CONTEXT: Ubiquitous Language — Feature 001

<!-- Companion document to spec.md. Lists canonical domain terms used across the feature. -->
<!-- Generated in CRISPY Clarify phase. -->

| Field       | Value                                        |
|-------------|----------------------------------------------|
| **Feature** | 001 · shared-types-schemas-and-providers     |
| **Project** | 003-imaginary-friend                         |
| **Date**    | 2026-05-10                                   |

---

## Domain Terms

### Companion

A named, archetype-specific AI persona the child chooses at first launch. One of five fixed archetypes: `pip`, `mochi`, `violet`, `sunny`, `minty`. The companion is identified by a UUID, has a child-assigned `display_name`, and optional `accent_overrides` (color tweaks). Stored durably on the device.

### ChildProfile

The minimal set of personal context the child voluntarily shares: first name, birthday (month + day only — **never the year**), favorite color, favorite toy, and a free-form `interests` list. All fields are optional. The profile is combined with `Companion` and `MemorySnippet[]` to form the `memory_envelope` sent on every turn.

### MemorySnippet

A single remembered fact, preference, or story-state recorded by the mobile client. Has three `kind` values:

| Kind          | Retention policy                | Example                                   |
|---------------|---------------------------------|-------------------------------------------|
| `preference`  | Long (until factory reset)      | "Loves dinosaurs"                         |
| `fact`        | Session-only                    | "Playing Math Time right now"             |
| `story-state` | Activity-scoped (one story arc) | "Page 3 of the dragon adventure"          |

The `content` field is PII-redacted at write time **and** immediately before envelope send (see architecture.md §5). Expires at `expires_at` (nullable — null means indefinite).

### MemoryRecord

The at-rest structure stored in the mobile `expo-sqlite` database. Wraps `Companion`, `ChildProfile`, and `MemorySnippet[]` into a single retrievable record.

### KidSafeRequest

The full multipart request envelope sent by the mobile client on every `/v1/turn` call. Contains:
- `session_id` — ephemeral UUID minted by `/v1/session/start`
- `bearer_hash` — SHA-256 of the bearer (audit only; never the raw bearer)
- `audio_chunk` — the mic-captured audio as `Uint8Array` (PCM16 / Opus / AAC)
- `audio_format` — one of `"pcm16" | "opus" | "aac"`
- `memory_envelope` — companion + partial child_profile + ≤ 64 memory snippets
- `activity_mode` — one of `"story" | "math" | "learning" | "play" | "open-chat"`
- `client_caps` — `cue_protocol_version: 1` + `accepts_audio_format: string[]`

### KidSafeResponse

The SSE event union the gateway streams back. Discriminated by `type`:

| `type`     | Payload                                              | Purpose                                 |
|------------|------------------------------------------------------|-----------------------------------------|
| `token`    | `{ delta: string }`                                  | LLM text token (caption overlay)        |
| `cue`      | `AnimationCue`                                       | Animation trigger for Reanimated         |
| `refusal`  | `{ refusal_reason: RefusalReason; copy: string }`    | Kid-safe redirect / hard refusal        |
| `error`    | `{ code: string; message: string }`                  | Structured error to surface in UI       |

A single SSE frame may be a `refusal` event followed immediately by a companion `cue` event (the "refusal-with-cue" pattern).

### AnimationCue

A structured trigger for the Reanimated animation dispatcher on the mobile client. Fields:

| Field       | Type / Constraints                                                | Default |
|-------------|-------------------------------------------------------------------|---------|
| `name`      | `"float" \| "pop" \| "wave" \| "slide" \| "ripple" \| "pulse" \| "shimmer"` | — (required) |
| `intensity` | `number` in `[0, 1]`                                             | `1`     |
| `delay_ms`  | `integer` in `[0, 2000]`                                         | `0`     |

### RefusalReason

An enum of structured reasons the gateway (or mobile client) can classify a refusal. Values:

| Value                       | Trigger                                                        |
|-----------------------------|----------------------------------------------------------------|
| `profanity`                 | Profanity detected in child input or LLM output               |
| `nsfw`                      | NSFW content (OpenAI Moderation API verdict)                   |
| `unsafe_topic`              | Topic outside the kid-safe envelope (e.g., weapons, drugs)     |
| `crisis`                    | Crisis topic (death / bullying / abuse) — triggers redirect    |
| `hallucination_risk`        | Domain where confident wrong answers are high-risk             |
| `physical_safety`           | Dangerous physical-action prompt detected                      |
| `rate_limit`                | Per-session / per-bearer rate cap breached                     |
| `memory_envelope_too_large` | `memory_snippets` > 64 entries or > 32 KB                      |
| `unknown`                   | Catch-all for unexpected classifier output                     |

*(The gateway is authoritative on the copy text shown to the child; this package only owns the enum.)*

### LLMProvider

Interface for the text / multimodal generation layer. Concrete implementation (`OpenAILLMProvider`) lives in `apps/gateway`. Methods: at minimum `complete(prompt, options)` returning an async iterable of token strings.

### STTProvider

Interface for streaming speech-to-text. Concrete implementation (`OpenAISTTProvider`) uses `gpt-4o-transcribe`. Methods: at minimum `transcribe(audioChunk, format)` returning a transcript string.

### TTSProvider

Interface for text-to-speech. Concrete implementation (`OpenAITTSProvider`) uses `tts-1-hd / nova`. Methods: at minimum `synthesize(text, options)` returning an async iterable of audio chunks.

### VisionProvider

Interface for multimodal visual understanding. Concrete implementation shares the `gpt-5` endpoint. Methods: at minimum `describe(imageBytes, prompt)` returning a description string.

### ModerationProvider

Interface for content safety classification. Concrete implementation uses `omni-moderation-latest`. Methods: at minimum `moderate(text)` returning a `{ flagged: boolean; categories: string[] }` result.

### activity_mode

One of five structured activity contexts that alter the system prompt and UI tint:

| Value         | UI tint | Focus                           |
|---------------|---------|----------------------------------|
| `story`       | purple  | Collaborative storytelling       |
| `math`        | blue    | Early arithmetic practice        |
| `learning`    | green   | Factual Q&A / early reading      |
| `play`        | orange  | Open creative play               |
| `open-chat`   | default | Unstructured conversation        |

### memory_envelope

The subset of durable memory the mobile client assembles and ships on every `/v1/turn` request. The gateway is stateless with respect to child memory; it reads only what arrives in the envelope. Subject to a **size cap**: ≤ 64 `MemorySnippet` entries AND ≤ 32 KB serialised JSON.

### PII redactor

A client-side pipeline step that runs immediately before the `memory_envelope` is serialised for transmission. Strips street-address-shaped tokens, last names after honorifics, email, phone, and age-with-year from `MemorySnippet.content`. The redactor is **not** part of this package — it lives in `apps/mobile`. This package only defines the schema the redactor validates against.

### bearer_hash

SHA-256 hex digest of the build-time-injected bearer key the client used. Only the hash is included in the `KidSafeRequest` and written to the audit log — never the raw bearer. Prevents a leaked audit log from exposing a live bearer credential.

### cue_protocol_version

A forward-compatibility signal in `client_caps`. Currently locked at `1`. When a new `AnimationCue.name` value is added, the gateway gates emission on this version so older clients that do not know the new cue name receive it anyway and silently no-op per the forward-compat rule.
