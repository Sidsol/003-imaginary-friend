# Plan: 001 · shared-types-schemas-and-providers

<!-- CRISPY Phase: PLAN → produces plan.md -->
<!-- File-level tactical implementation plan -->

| Field        | Value                                                    |
|--------------|----------------------------------------------------------|
| **Feature**  | 001 · shared-types-schemas-and-providers                 |
| **Project**  | 003-imaginary-friend                                     |
| **Date**     | 2026-05-10                                               |
| **Package**  | `packages/shared-types` in `D:\Repos\imaginary-friend\` |

---

## 1. Source File Layout

```
packages/shared-types/
├── package.json                    ← MODIFY: add vitest devDep + test script
├── tsconfig.json                   ← no change (already correct)
└── src/
    ├── index.ts                    ← REPLACE stub with barrel re-exports
    ├── primitives.ts               ← NEW
    ├── animation-cue.ts            ← NEW
    ├── memory.ts                   ← NEW
    ├── turn-envelope.ts            ← NEW
    ├── sse-response.ts             ← NEW
    ├── providers/
    │   ├── index.ts                ← NEW (sub-barrel)
    │   ├── llm.ts                  ← NEW
    │   ├── stt.ts                  ← NEW
    │   ├── tts.ts                  ← NEW
    │   ├── vision.ts               ← NEW
    │   └── moderation.ts           ← NEW
    └── __tests__/
        ├── primitives.test.ts      ← NEW
        ├── animation-cue.test.ts   ← NEW
        ├── memory.test.ts          ← NEW
        ├── turn-envelope.test.ts   ← NEW
        ├── sse-response.test.ts    ← NEW
        └── providers.type-test.ts  ← NEW (compile-only, no runtime assertions)
```

---

## 2. File-by-File Plan

### `package.json` (modify)

**Changes:**
1. Add `"vitest": "^2.0.0"` to `devDependencies`.
2. Add `"test": "vitest --run"` to `scripts`.

**Rationale:** Turbo `pipeline.test` task maps to each package's `test` script. Without this, `pnpm test` at the root runs `turbo run test` which silently no-ops for `packages/shared-types`.

**Do NOT add `@types/node`** — by using `z.instanceof(Uint8Array)` (a DOM global, always available in TypeScript's `lib`) and `z.int()` (no Node types needed), `src/` avoids any Node-specific type references. Adding `@types/node` without needing it pulls in Node global augmentations that could mask cross-env issues.

---

### `src/primitives.ts` (new)

**Purpose:** Foundational type primitives used by all other schemas.

**Exports:**
```ts
import { z } from "zod";

/**
 * ISO-8601 timestamp string with optional UTC offset.
 * Used for created_at / expires_at fields throughout the memory domain.
 */
export const IsoTimestamp = z.string().datetime({ offset: true });

/**
 * Structured reasons a turn may be refused or redirected by the gateway.
 * The gateway owns kid-redirect copy strings; this package owns only the enum.
 * See architecture.md §5 boundary table and §6.2 audit-log schema.
 */
export const RefusalReason = z.enum([
  "profanity",
  "nsfw",
  "unsafe_topic",
  "crisis",
  "hallucination_risk",
  "physical_safety",
  "rate_limit",
  "memory_envelope_too_large",
  "unknown",
]);

export type RefusalReason = z.infer<typeof RefusalReason>;
export type IsoTimestamp  = z.infer<typeof IsoTimestamp>;
```

**Import style:** All intra-package imports must use `.js` extension: `import { IsoTimestamp } from "./primitives.js";`

---

### `src/animation-cue.ts` (new)

**Purpose:** The `AnimationCue` schema sent by the gateway and dispatched to the Reanimated runtime on the mobile client.

**Exports:**
```ts
import { z } from "zod";

/** Animation cue names matching the design-system motion tokens (architecture.md §5). */
export const AnimationCueName = z.enum([
  "float", "pop", "wave", "slide", "ripple", "pulse", "shimmer",
]);

/**
 * Animation cue emitted by the LLM via tool-calling and re-emitted by the gateway
 * as a named SSE event. Dispatched to the Reanimated runtime on mobile.
 * See architecture.md §5 "Animation cue protocol (concrete)".
 */
export const AnimationCue = z.object({
  name:      AnimationCueName,
  intensity: z.number().min(0).max(1).default(1),
  delay_ms:  z.int().min(0).max(2000).default(0),
});

export type AnimationCueName = z.infer<typeof AnimationCueName>;
export type AnimationCue     = z.infer<typeof AnimationCue>;
```

**Zod 4 note:** Use `z.int()` (not the legacy `z.number().int()`) for `delay_ms`.

---

### `src/memory.ts` (new)

**Purpose:** All §6.1 durable-memory shapes plus the size-cap helper.

**Exports:**
```ts
import { z }            from "zod";
import { IsoTimestamp } from "./primitives.js";

export const Companion = z.object({
  id:               z.uuid(),
  archetype:        z.enum(["pip","mochi","violet","sunny","minty"]),
  display_name:     z.string().min(1),
  accent_overrides: z.record(z.string(), z.string()).optional(),
  created_at:       IsoTimestamp,
});

export const ChildProfile = z.object({
  first_name:     z.string().optional(),
  birthday:       z.object({
    month: z.int().min(1).max(12),
    day:   z.int().min(1).max(31),
    // NO year field — architecture §6.1 "month/day only, no year"
  }).optional(),
  favorite_color: z.string().optional(),
  favorite_toy:   z.string().optional(),
  interests:      z.array(z.string()).default([]),
});

export const MemorySnippet = z.object({
  id:         z.uuid(),
  kind:       z.enum(["preference","fact","story-state"]),
  content:    z.string(),
  created_at: IsoTimestamp,
  expires_at: IsoTimestamp.nullable(),
});

export const MemoryRecord = z.object({
  companion:       Companion,
  child_profile:   ChildProfile,
  memory_snippets: z.array(MemorySnippet),
});

export type Companion      = z.infer<typeof Companion>;
export type ChildProfile   = z.infer<typeof ChildProfile>;
export type MemorySnippet  = z.infer<typeof MemorySnippet>;
export type MemoryRecord   = z.infer<typeof MemoryRecord>;

const MAX_SNIPPET_COUNT  = 64;
const MAX_ENVELOPE_BYTES = 32 * 1024; // 32 KB

/**
 * Returns true if the snippets array is within the memory_envelope size cap:
 * ≤ 64 entries AND ≤ 32 KB serialised JSON.
 * See architecture.md §5 "Size cap" (Request envelope POST /v1/turn).
 */
export function validateMemoryEnvelopeSize(snippets: MemorySnippet[]): boolean {
  if (snippets.length > MAX_SNIPPET_COUNT) return false;
  return JSON.stringify(snippets).length <= MAX_ENVELOPE_BYTES;
}
```

**`ChildProfile.strict()` note:** The `ChildProfile` schema uses a plain `z.object()` which in Zod 4 is **non-strict by default** (extra fields are stripped, not rejected). Consider calling `.strict()` if the gateway should reject envelopes with extra unknown fields on `birthday`. For PoC, strip-mode is acceptable.

---

### `src/turn-envelope.ts` (new)

**Purpose:** The `KidSafeRequest` schema — the full `POST /v1/turn` request envelope.

**Exports:**
```ts
import { z }            from "zod";
import { Companion, ChildProfile, MemorySnippet } from "./memory.js";
import { RefusalReason } from "./primitives.js";

export const KidSafeRequest = z.object({
  session_id:      z.uuid(),
  bearer_hash:     z.string().length(64),   // SHA-256 hex digest; 64 hex chars
  // DEVIATION from architecture.md §5: z.instanceof(Uint8Array) replaces z.instanceof(Buffer)
  // Buffer is Node-only; Uint8Array is available in both Node and the Expo/RN runtime.
  audio_chunk:     z.instanceof(Uint8Array),
  audio_format:    z.enum(["pcm16","opus","aac"]),
  memory_envelope: z.object({
    companion:       Companion,
    child_profile:   ChildProfile.partial(),
    memory_snippets: z.array(MemorySnippet).max(64),
  }),
  activity_mode:   z.enum(["story","math","learning","play","open-chat"]),
  client_caps:     z.object({
    cue_protocol_version: z.literal(1),
    accepts_audio_format: z.array(z.string()),
  }),
});

export type KidSafeRequest = z.infer<typeof KidSafeRequest>;
```

**Important:** The Zod `z.instanceof(Uint8Array)` check will always **pass in the gateway** (Node 22: `Uint8Array` is the supertype of `Buffer`; `Buffer extends Uint8Array`). It will also pass in the Expo runtime where the audio chunk is a native `Uint8Array`. This is the correct cross-environment behaviour.

---

### `src/sse-response.ts` (new)

**Purpose:** The `KidSafeResponse` discriminated union — the SSE event shapes streamed by the gateway.

**Exports:**
```ts
import { z }            from "zod";
import { AnimationCue } from "./animation-cue.js";
import { RefusalReason } from "./primitives.js";

export const KidSafeResponse = z.discriminatedUnion("type", [
  // Token event: a LLM text delta for the caption overlay
  z.object({
    type:  z.literal("token"),
    delta: z.string(),
  }),
  // Cue event: animation trigger for the Reanimated dispatcher
  z.object({
    type:      z.literal("cue"),
  }).merge(AnimationCue),
  // Refusal event: kid-safe redirect; copy string is gateway-owned, enum is shared-types-owned
  z.object({
    type:           z.literal("refusal"),
    refusal_reason: RefusalReason,
    copy:           z.string(),
  }),
  // Error event: structured gateway error for client fallback rendering
  z.object({
    type:    z.literal("error"),
    code:    z.string(),
    message: z.string(),
  }),
]);

export type KidSafeResponse = z.infer<typeof KidSafeResponse>;

/** Narrow helper types for each event variant */
export type TokenEvent   = Extract<KidSafeResponse, { type: "token" }>;
export type CueEvent     = Extract<KidSafeResponse, { type: "cue" }>;
export type RefusalEvent = Extract<KidSafeResponse, { type: "refusal" }>;
export type ErrorEvent   = Extract<KidSafeResponse, { type: "error" }>;
```

---

### `src/providers/llm.ts` (new)

```ts
/** Options for LLM completion calls. */
export interface LLMOptions {
  model?:       string;
  temperature?: number;
  max_tokens?:  number;
  tools?:       unknown[];   // structured-outputs / tool-calling spec (provider-specific)
}

/**
 * Provider interface for text / multimodal LLM generation.
 * Concrete implementation: OpenAILLMProvider in apps/gateway (feature 003).
 * See architecture.md §3 "LLM provider" and {#tech-stack} "Provider abstraction".
 */
export interface LLMProvider {
  complete(prompt: string, options?: LLMOptions): AsyncIterable<string>;
}
```

---

### `src/providers/stt.ts` (new)

```ts
/** Audio formats accepted by the STT provider (mirrors KidSafeRequest.audio_format). */
export type AudioFormat = "pcm16" | "opus" | "aac";

/**
 * Provider interface for streaming speech-to-text.
 * Default implementation: OpenAI gpt-4o-transcribe (streaming).
 * See architecture.md §3 "STT provider".
 */
export interface STTProvider {
  transcribe(audio: Uint8Array, format: AudioFormat): Promise<string>;
}
```

---

### `src/providers/tts.ts` (new)

```ts
/** Options for TTS synthesis. */
export interface TTSOptions {
  voice?:  string;   // default: "nova" per architecture.md §3
  model?:  string;   // default: "tts-1-hd"
  format?: string;   // e.g. "mp3", "opus"
}

/**
 * Provider interface for text-to-speech synthesis.
 * Default implementation: OpenAI tts-1-hd / nova.
 * See architecture.md §3 "TTS provider".
 */
export interface TTSProvider {
  synthesize(text: string, options?: TTSOptions): AsyncIterable<Uint8Array>;
}
```

---

### `src/providers/vision.ts` (new)

```ts
/**
 * Provider interface for multimodal visual understanding.
 * Default implementation: OpenAI gpt-5 with image_url input.
 * Frames are JPEG-compressed at quality 0.7 per architecture.md §3 "Vision".
 * See architecture.md §3 "Vision".
 */
export interface VisionProvider {
  describe(image: Uint8Array, prompt: string): Promise<string>;
}
```

---

### `src/providers/moderation.ts` (new)

```ts
/** Result shape returned by the moderation provider. */
export interface ModerationResult {
  flagged:    boolean;
  categories: string[];
  scores?:    Record<string, number>;
}

/**
 * Provider interface for content safety classification.
 * Default implementation: OpenAI omni-moderation-latest (pre- and post-LLM sandwich).
 * See architecture.md §3 "Moderation" and §5 streaming pipeline.
 */
export interface ModerationProvider {
  moderate(text: string): Promise<ModerationResult>;
}
```

---

### `src/providers/index.ts` (new)

```ts
export type { LLMProvider, LLMOptions }          from "./llm.js";
export type { STTProvider, AudioFormat }         from "./stt.js";
export type { TTSProvider, TTSOptions }          from "./tts.js";
export type { VisionProvider }                   from "./vision.js";
export type { ModerationProvider, ModerationResult } from "./moderation.js";
```

---

### `src/index.ts` (replace stub)

```ts
// Barrel export for imaginary-friend-shared-types.
// Import any schema or provider interface from this single path:
//   import { KidSafeRequest, LLMProvider } from "imaginary-friend-shared-types"

export * from "./primitives.js";
export * from "./animation-cue.js";
export * from "./memory.js";
export * from "./turn-envelope.js";
export * from "./sse-response.js";
export * from "./providers/index.js";
```

---

## 3. Dev Dependencies to Add

Run inside `packages/shared-types/`:

```bash
pnpm add -D vitest@^2.0.0
```

This installs `vitest` and updates `package.json`. The gateway's `vitest ^4.1.5` is independent; pnpm workspace isolation keeps them separate.

---

## 4. Build Validation

After Slice 4 completes:

```bash
cd D:\Repos\imaginary-friend
pnpm --filter imaginary-friend-shared-types build
pnpm --filter imaginary-friend-shared-types typecheck
pnpm --filter imaginary-friend-shared-types test
```

All three commands must exit 0.

---

## Reviewer Findings

*(Self-review pass — compressed two-stage gate, autopilot)*

### High

*(none)*

### Medium

- **RF-M-03 — `z.object().merge(AnimationCue)` requires verification against Zod 4 API.** The plan uses `.merge()` on a `z.object()` with the `AnimationCue` schema to compose the `cue` SSE event. In Zod 4, `.merge()` is available on `ZodObject`. The `AnimationCue` schema is itself a `ZodObject`. This should work, but the implementer should verify at Slice 3 that `z.object({ type: z.literal("cue") }).merge(AnimationCue)` type-checks cleanly. Fallback: spread the AnimationCue fields manually in the cue object literal.

- **RF-M-04 — `bearer_hash` length validation (64 hex chars) adds a schema constraint not in architecture.md §5.** Architecture §5 specifies `bearer_hash: z.string()` without a length constraint. This plan adds `.length(64)` for SHA-256 hex fidelity. This is a deliberate tightening — document in the implementation comment and confirm the gateway's SHA-256 hash output is always 64 hex chars (it is: `crypto.createHash("sha256").digest("hex")` always produces 64 characters). Accept as an improvement.

### Low

- **RF-L-04 — `TTSOptions.format` is untyped `string`.** The architecture pins `mp3/opus` as formats, but leaving it as `string` keeps the interface extensible for future TTS codecs. Acceptable at PoC.

- **RF-L-05 — `LLMOptions.tools` is typed `unknown[]`.** Tool-calling shapes are provider-specific (OpenAI function schemas differ from Anthropic tool schemas). Using `unknown[]` avoids importing provider-specific types into the interface. Correct decision; accept.
