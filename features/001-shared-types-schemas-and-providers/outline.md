# Outline: 001 · shared-types-schemas-and-providers

<!-- CRISPY Phase: STRUCTURE → produces outline.md -->
<!-- Vertical slice decomposition with dependency graph and checkpoint criteria -->

| Field        | Value                                                    |
|--------------|----------------------------------------------------------|
| **Feature**  | 001 · shared-types-schemas-and-providers                 |
| **Project**  | 003-imaginary-friend                                     |
| **Date**     | 2026-05-10                                               |
| **Slices**   | 4                                                        |

---

## Slice Dependency Graph

```yaml
slices:
  - id: 1
    name: primitives-and-refusal-and-cue
    depends_on: []

  - id: 2
    name: memory-domain
    depends_on: [1]

  - id: 3
    name: turn-envelope-and-sse
    depends_on: [1, 2]

  - id: 4
    name: provider-interfaces-and-barrel
    depends_on: [1, 2, 3]

parallel_safe_pairs: []
# Reason: Each slice builds on the previous; no two slices are independent of each other.
```

```
Slice 1 ──► Slice 2 ──► Slice 3 ──► Slice 4
```

---

## Slice 1 — Primitives, RefusalReason Enum, AnimationCue

### Purpose

Lay the primitive foundation that all other slices depend on. Establishes the `RefusalReason` enum, simple type helpers (ISO timestamp), and the `AnimationCue` schema. These have zero intra-package dependencies — they are the dependency leaves.

Also adds `vitest` to `devDependencies` and the `test` script to `package.json` so the Turbo test pipeline is satisfiable from this point forward.

### Files touched

```
packages/shared-types/
  package.json                    ← add vitest devDep + test script
  src/
    primitives.ts                 ← NEW — RefusalReason enum, IsoTimestamp type helper
    animation-cue.ts              ← NEW — AnimationCue zod object schema
    __tests__/
      primitives.test.ts          ← NEW — parse-success + parse-failure for RefusalReason
      animation-cue.test.ts       ← NEW — parse-success + parse-failure for AnimationCue
```

### Schema details

**`primitives.ts`:**
- `RefusalReason` = `z.enum(["profanity","nsfw","unsafe_topic","crisis","hallucination_risk","physical_safety","rate_limit","memory_envelope_too_large","unknown"])` — covers all §6.2 values.
- `IsoTimestamp` = `z.string().datetime({ offset: true })` — ISO-8601 with optional offset; used for `created_at` / `expires_at` fields.

**`animation-cue.ts`:**
- `AnimationCue` = `z.object({ name: z.enum([...7 values]), intensity: z.number().min(0).max(1).default(1), delay_ms: z.int().min(0).max(2000).default(0) })`

### Test cases

| File                    | Test case                                                                |
|-------------------------|--------------------------------------------------------------------------|
| `primitives.test.ts`    | Parse-success: each `RefusalReason` value                                |
| `primitives.test.ts`    | Parse-failure: unknown string value                                      |
| `primitives.test.ts`    | Parse-success: valid ISO timestamp                                       |
| `primitives.test.ts`    | Parse-failure: plain date string (no time) fails `z.string().datetime()` |
| `animation-cue.test.ts` | Parse-success: all required fields present, correct defaults applied     |
| `animation-cue.test.ts` | Parse-failure: `intensity` > 1 rejected                                  |
| `animation-cue.test.ts` | Parse-failure: `delay_ms` > 2000 rejected                                |
| `animation-cue.test.ts` | Parse-failure: unknown `name` value rejected                             |
| `animation-cue.test.ts` | Parse-success: `intensity` omitted → defaults to `1`                    |
| `animation-cue.test.ts` | Parse-success: `delay_ms` omitted → defaults to `0`                     |

### Checkpoint criteria

- [ ] `tsc --noEmit` exits 0 in `packages/shared-types`
- [ ] `vitest --run` exits 0 (all Slice 1 tests pass)
- [ ] `tsc` (build) produces `dist/index.js` + `dist/index.d.ts` (stub barrel still in place)
- [ ] `package.json` has `"test": "vitest --run"` and `"vitest"` in devDependencies

---

## Slice 2 — Memory Domain

### Purpose

Implement the four §6.1 memory-domain schemas: `Companion`, `ChildProfile`, `MemorySnippet`, and `MemoryRecord`. Also adds the `validateMemoryEnvelopeSize` helper function (size-cap enforcement that cannot be expressed in Zod alone).

Depends on Slice 1 for `IsoTimestamp`.

### Files touched

```
packages/shared-types/
  src/
    memory.ts                     ← NEW — Companion, ChildProfile, MemorySnippet, MemoryRecord,
                                           validateMemoryEnvelopeSize
    __tests__/
      memory.test.ts              ← NEW — parse-success + parse-failure for all 4 schemas + helper
```

### Schema details

**`memory.ts`:**
- `Companion` = `z.object({ id: z.uuid(), archetype: z.enum(["pip","mochi","violet","sunny","minty"]), display_name: z.string().min(1), accent_overrides: z.record(z.string(), z.string()).optional(), created_at: IsoTimestamp })`
- `ChildProfile` = `z.object({ first_name: z.string().optional(), birthday: z.object({ month: z.int().min(1).max(12), day: z.int().min(1).max(31) }).optional(), favorite_color: z.string().optional(), favorite_toy: z.string().optional(), interests: z.array(z.string()).default([]) })`
- `MemorySnippet` = `z.object({ id: z.uuid(), kind: z.enum(["preference","fact","story-state"]), content: z.string(), created_at: IsoTimestamp, expires_at: IsoTimestamp.nullable() })`
- `MemoryRecord` = `z.object({ companion: Companion, child_profile: ChildProfile, memory_snippets: z.array(MemorySnippet) })`
- `validateMemoryEnvelopeSize(snippets: z.infer<typeof MemorySnippet>[])` → `boolean`: returns `true` iff `snippets.length <= 64 && JSON.stringify(snippets).length <= 32 * 1024`

### Test cases

| File              | Test case                                                                   |
|-------------------|-----------------------------------------------------------------------------|
| `memory.test.ts`  | Parse-success: valid `Companion` with all fields                            |
| `memory.test.ts`  | Parse-failure: `archetype` unknown value                                    |
| `memory.test.ts`  | Parse-success: `ChildProfile` with all fields omitted (all optional)        |
| `memory.test.ts`  | Parse-failure: `birthday.month` = 13 rejected                               |
| `memory.test.ts`  | Parse-failure: `birthday.year` field present → rejected (strict mode extra) |
| `memory.test.ts`  | Parse-success: `MemorySnippet` with `expires_at: null`                      |
| `memory.test.ts`  | Parse-success: `MemoryRecord` with empty `memory_snippets` array            |
| `memory.test.ts`  | `validateMemoryEnvelopeSize` → `true` for 64 snippets under 32 KB           |
| `memory.test.ts`  | `validateMemoryEnvelopeSize` → `false` for 65 snippets                     |
| `memory.test.ts`  | `validateMemoryEnvelopeSize` → `false` for snippets totalling > 32 KB      |

### Checkpoint criteria

- [ ] `tsc --noEmit` exits 0
- [ ] `vitest --run` exits 0 (Slice 1 + Slice 2 tests all pass)
- [ ] `tsc` build succeeds; `dist/` updated

---

## Slice 3 — Turn Envelope (`KidSafeRequest`) + SSE Response Union (`KidSafeResponse`)

### Purpose

Implement the two request/response boundary schemas. These are the most critical schemas for gateway-mobile interop and directly implement architecture.md §5.

Depends on Slice 1 (`RefusalReason`, `AnimationCue`) and Slice 2 (`Companion`, `ChildProfile`, `MemorySnippet`).

### Files touched

```
packages/shared-types/
  src/
    turn-envelope.ts              ← NEW — KidSafeRequest
    sse-response.ts               ← NEW — KidSafeResponse discriminated union
    __tests__/
      turn-envelope.test.ts       ← NEW
      sse-response.test.ts        ← NEW
```

### Schema details

**`turn-envelope.ts`:**
```ts
export const KidSafeRequest = z.object({
  session_id:      z.uuid(),
  bearer_hash:     z.string().length(64),          // SHA-256 hex = 64 chars
  audio_chunk:     z.instanceof(Uint8Array),
  audio_format:    z.enum(["pcm16","opus","aac"]),
  memory_envelope: z.object({
    companion:        Companion,
    child_profile:    ChildProfile.partial(),
    memory_snippets:  z.array(MemorySnippet).max(64),
  }),
  activity_mode:   z.enum(["story","math","learning","play","open-chat"]),
  client_caps:     z.object({
    cue_protocol_version:  z.literal(1),
    accepts_audio_format:  z.array(z.string()),
  }),
});
```

**`sse-response.ts`:**
```ts
export const KidSafeResponse = z.discriminatedUnion("type", [
  z.object({ type: z.literal("token"),   delta:          z.string() }),
  z.object({ type: z.literal("cue"),     ...AnimationCueParts }),   // spread AnimationCue fields
  z.object({ type: z.literal("refusal"), refusal_reason: RefusalReason, copy: z.string() }),
  z.object({ type: z.literal("error"),   code:           z.string(), message: z.string() }),
]);
```

Note: The `cue` event embeds `AnimationCue` fields inline (via `z.object({ type: z.literal("cue") }).merge(AnimationCue)`).

### Test cases

| File                      | Test case                                                              |
|---------------------------|------------------------------------------------------------------------|
| `turn-envelope.test.ts`   | Parse-success: complete valid `KidSafeRequest`                         |
| `turn-envelope.test.ts`   | Parse-failure: `session_id` not a UUID                                 |
| `turn-envelope.test.ts`   | Parse-failure: `audio_chunk` is a plain string (not Uint8Array)        |
| `turn-envelope.test.ts`   | Parse-failure: `memory_snippets` array length 65 rejected              |
| `turn-envelope.test.ts`   | Parse-failure: unknown `activity_mode`                                 |
| `turn-envelope.test.ts`   | Parse-failure: `cue_protocol_version` = 2 (not literal 1)             |
| `sse-response.test.ts`    | Parse-success: `{ type: "token", delta: "Hello" }` → narrowed to token |
| `sse-response.test.ts`    | Parse-success: `{ type: "cue", name: "wave", ... }` → narrowed to cue |
| `sse-response.test.ts`    | Parse-success: `{ type: "refusal", ... }` → narrowed to refusal        |
| `sse-response.test.ts`    | Parse-success: `{ type: "error", ... }` → narrowed to error            |
| `sse-response.test.ts`    | Parse-failure: unknown `type` discriminant                             |
| `sse-response.test.ts`    | TypeScript narrowing: `switch(event.type)` exhaustive (compile check)  |

### Checkpoint criteria

- [ ] `tsc --noEmit` exits 0
- [ ] `vitest --run` exits 0 (all three slices' tests pass)
- [ ] `tsc` build succeeds

---

## Slice 4 — Provider Interfaces + Barrel Export + Package Build Green

### Purpose

Add the five provider interfaces, wire the barrel `src/index.ts` to export everything, and confirm the full package build passes with `dist/index.js` + `dist/index.d.ts` present.

No runtime tests for interfaces (they are TypeScript-only). A `providers.type-test.ts` file uses `// @ts-expect-error` annotations and type-assertion patterns to confirm TypeScript enforces interface compliance at compile time.

### Files touched

```
packages/shared-types/
  src/
    index.ts                      ← REPLACE stub — barrel re-exports all modules
    providers/
      llm.ts                      ← NEW — LLMProvider
      stt.ts                      ← NEW — STTProvider
      tts.ts                      ← NEW — TTSProvider
      vision.ts                   ← NEW — VisionProvider
      moderation.ts               ← NEW — ModerationProvider
      index.ts                    ← NEW — sub-barrel re-export
    __tests__/
      providers.type-test.ts      ← NEW — TypeScript compile-level test only
```

### Interface details

**`llm.ts`:**
```ts
export interface LLMProvider {
  complete(prompt: string, options?: LLMOptions): AsyncIterable<string>;
}
```

**`stt.ts`:**
```ts
export interface STTProvider {
  transcribe(audio: Uint8Array, format: "pcm16" | "opus" | "aac"): Promise<string>;
}
```

**`tts.ts`:**
```ts
export interface TTSProvider {
  synthesize(text: string, options?: TTSOptions): AsyncIterable<Uint8Array>;
}
```

**`vision.ts`:**
```ts
export interface VisionProvider {
  describe(image: Uint8Array, prompt: string): Promise<string>;
}
```

**`moderation.ts`:**
```ts
export interface ModerationProvider {
  moderate(text: string): Promise<ModerationResult>;
}
```

Supporting option/result types (e.g., `LLMOptions`, `TTSOptions`, `ModerationResult`) are defined in the same file as the interface. They are minimal — only fields referenced in architecture.md §3.

### Barrel (`src/index.ts`)

```ts
export * from "./primitives.js";
export * from "./animation-cue.js";
export * from "./memory.js";
export * from "./turn-envelope.js";
export * from "./sse-response.js";
export * from "./providers/index.js";

// Re-export inferred types for convenience
export type { z as ZodLib } from "zod";   // intentionally NOT re-exported — consumers import z directly
```

Note: The barrel does **not** re-export `z` from zod. Consumers import their own `z` from `zod`. The barrel only exports schemas (which are Zod instances) and inferred types.

### Type-level test (`providers.type-test.ts`)

```ts
// This file is a compile-level test only. It should type-check without runtime errors.
import type { LLMProvider, STTProvider, TTSProvider, VisionProvider, ModerationProvider } from "../index.js";

// A minimal stub implementation should satisfy each interface.
const _llm: LLMProvider = {
  async *complete(_prompt: string) { yield ""; },
};
const _stt: STTProvider = {
  async transcribe(_audio: Uint8Array, _format: "pcm16") { return ""; },
};
// ... etc.
```

### Checkpoint criteria

- [ ] `tsc --noEmit` exits 0 (all files including providers/)
- [ ] `vitest --run` exits 0 (all four slices' tests pass, including compile-level type test)
- [ ] `tsc` build produces `dist/index.js` + `dist/index.d.ts` with no errors
- [ ] `dist/index.d.ts` exports `KidSafeRequest`, `KidSafeResponse`, `AnimationCue`, `RefusalReason`, `Companion`, `ChildProfile`, `MemorySnippet`, `MemoryRecord`, `LLMProvider`, `STTProvider`, `TTSProvider`, `VisionProvider`, `ModerationProvider`, `validateMemoryEnvelopeSize`
- [ ] `src/**` contains zero occurrences of `import ... from "openai"`, `Buffer`, or any analytics SDK name

---

## Summary

| Slice | Name                              | Dependencies | New files | Test files |
|-------|-----------------------------------|--------------|-----------|------------|
| 1     | primitives-and-refusal-and-cue    | none         | 2         | 2          |
| 2     | memory-domain                     | [1]          | 1         | 1          |
| 3     | turn-envelope-and-sse             | [1,2]        | 2         | 2          |
| 4     | provider-interfaces-and-barrel    | [1,2,3]      | 7         | 1          |
| **Total** |                               |              | **12**    | **6**      |
