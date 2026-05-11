# Tasks: 001 · shared-types-schemas-and-providers

<!-- CRISPY Phase: PLAN → produces tasks.md -->
<!-- Concrete task breakdown per slice, P1 priority, parallelism notes -->

| Field        | Value                                                    |
|--------------|----------------------------------------------------------|
| **Feature**  | 001 · shared-types-schemas-and-providers                 |
| **Project**  | 003-imaginary-friend                                     |
| **Date**     | 2026-05-10                                               |

---

## Slice 1 — Primitives, RefusalReason, AnimationCue

> **Dependency:** none — implement first.

### T-1-01 · Add vitest devDep + test script (P1)

**File:** `packages/shared-types/package.json`

**Steps:**
1. Run `pnpm add -D vitest@^2.0.0` in `packages/shared-types/`.
2. Confirm `"vitest": "^2.x.x"` appears in `devDependencies`.
3. Add `"test": "vitest --run"` to `scripts`.

**Acceptance:** `pnpm --filter imaginary-friend-shared-types test` exits 0 (no test files yet → vitest reports "no test files found" but exits 0).

**Parallelism:** Must complete before T-1-02 (otherwise `pnpm test` won't pick up test files).

---

### T-1-02 · Implement `src/primitives.ts` (P1)

**File:** `packages/shared-types/src/primitives.ts` (new)

**Implement:**
- `IsoTimestamp` = `z.string().datetime({ offset: true })`
- `RefusalReason` = `z.enum([...9 values])` — see plan.md for the full value list
- Export inferred types: `type RefusalReason` and `type IsoTimestamp`

**Zod 4 notes:**
- Import `z` from `"zod"` (default import path is fine; zod 4 re-exports from `v4/classic/external`).
- No `z.string().uuid()` here — reserved for memory.ts and turn-envelope.ts.

**Acceptance:** File exists; `tsc --noEmit` exits 0.

---

### T-1-03 · Implement `src/animation-cue.ts` (P1)

**File:** `packages/shared-types/src/animation-cue.ts` (new)

**Implement:**
- `AnimationCueName` enum: `"float" | "pop" | "wave" | "slide" | "ripple" | "pulse" | "shimmer"`
- `AnimationCue` object: `name`, `intensity` (0-1, default 1), `delay_ms` (int 0-2000, default 0)

**Zod 4 notes:**
- Use `z.int().min(0).max(2000).default(0)` for `delay_ms` — NOT `z.number().int()` (legacy).
- Use `z.number().min(0).max(1).default(1)` for `intensity` — no `z.int()` here (float is correct).

**Acceptance:** File exists; `tsc --noEmit` exits 0.

---

### T-1-04 · Write tests for `src/__tests__/primitives.test.ts` (P2)

**File:** `packages/shared-types/src/__tests__/primitives.test.ts` (new)

**Test cases (minimum):**
```
✓ RefusalReason parses "profanity"
✓ RefusalReason parses "memory_envelope_too_large"
✓ RefusalReason rejects unknown value "foobar"
✓ IsoTimestamp parses "2026-05-10T12:00:00Z"
✓ IsoTimestamp parses "2026-05-10T12:00:00+05:30"
✗ IsoTimestamp rejects "2026-05-10" (date only, no time)
```

**Acceptance:** `vitest --run` exits 0; all 6+ cases pass.

---

### T-1-05 · Write tests for `src/__tests__/animation-cue.test.ts` (P2)

**File:** `packages/shared-types/src/__tests__/animation-cue.test.ts` (new)

**Test cases (minimum):**
```
✓ Parses { name: "wave", intensity: 0.5, delay_ms: 100 }
✓ Applies defaults: omitting intensity → 1; omitting delay_ms → 0
✓ Rejects intensity > 1
✓ Rejects intensity < 0
✓ Rejects delay_ms > 2000
✓ Rejects delay_ms < 0
✓ Rejects delay_ms = 1.5 (non-integer)
✓ Rejects unknown name "bounce"
✓ Parses all 7 valid name values
```

**Acceptance:** `vitest --run` exits 0; all 9+ cases pass.

---

### T-1-06 · Update stub barrel to include Slice 1 (P1)

**File:** `packages/shared-types/src/index.ts` (modify stub)

Temporarily add:
```ts
export * from "./primitives.js";
export * from "./animation-cue.js";
```

This keeps the barrel current after each slice, making `tsc --noEmit` and `tsc` buildable at every step.

**Acceptance:** `tsc` exits 0 and produces `dist/`.

---

**Slice 1 Checkpoint:**
- [ ] `tsc --noEmit` exits 0
- [ ] `vitest --run` exits 0 (all slice 1 tests pass)
- [ ] `tsc` build exits 0, `dist/` present

---

## Slice 2 — Memory Domain

> **Dependency:** Slice 1 must be complete (imports `IsoTimestamp` from `primitives.ts`).

### T-2-01 · Implement `src/memory.ts` (P1)

**File:** `packages/shared-types/src/memory.ts` (new)

**Implement:**
- `Companion` — see plan.md for full schema
- `ChildProfile` — all fields optional; birthday has `month`/`day` only (**no year**)
- `MemorySnippet` — `expires_at` is nullable
- `MemoryRecord` — wraps the three above
- `validateMemoryEnvelopeSize(snippets: MemorySnippet[]): boolean` — see plan.md

**Zod 4 notes:**
- Use `z.uuid()` (not `z.string().uuid()` — deprecated) for `id` fields.
- Use `z.int().min(1).max(12)` and `z.int().min(1).max(31)` for birthday month/day.
- Import `IsoTimestamp` from `"./primitives.js"` (note `.js` extension — required for NodeNext).

**Intra-package import note:** ALWAYS use `.js` extension on local imports:
```ts
import { IsoTimestamp } from "./primitives.js";  ✓
import { IsoTimestamp } from "./primitives";      ✗  (NodeNext build error)
```

**Acceptance:** File exists; `tsc --noEmit` exits 0.

---

### T-2-02 · Write tests for `src/__tests__/memory.test.ts` (P2)

**File:** `packages/shared-types/src/__tests__/memory.test.ts` (new)

**Test cases (minimum):**
```
✓ Companion parses valid object with all fields
✓ Companion rejects unknown archetype "dragon"
✓ Companion rejects missing display_name
✓ ChildProfile parses with all fields absent (all optional)
✓ ChildProfile parses with birthday { month: 3, day: 15 }
✗ ChildProfile rejects birthday.month = 0 (below min 1)
✗ ChildProfile rejects birthday.month = 13 (above max 12)
✓ MemorySnippet parses with expires_at: null
✓ MemorySnippet parses with expires_at: valid ISO timestamp
✓ MemoryRecord parses with empty memory_snippets array
✓ validateMemoryEnvelopeSize([]) → true
✓ validateMemoryEnvelopeSize(Array(64).fill(snippet)) → true
✗ validateMemoryEnvelopeSize(Array(65).fill(snippet)) → false
✗ validateMemoryEnvelopeSize(largeSnippets > 32KB) → false
```

**Acceptance:** `vitest --run` exits 0; all 14+ cases pass.

---

### T-2-03 · Update barrel to include Slice 2 (P1)

Add to `src/index.ts`:
```ts
export * from "./memory.js";
```

**Acceptance:** `tsc` exits 0.

---

**Slice 2 Checkpoint:**
- [ ] `tsc --noEmit` exits 0
- [ ] `vitest --run` exits 0 (slice 1 + 2 tests all pass)
- [ ] `tsc` build exits 0

---

## Slice 3 — Turn Envelope + SSE Response

> **Dependency:** Slices 1 + 2 must be complete.

### T-3-01 · Implement `src/turn-envelope.ts` (P1)

**File:** `packages/shared-types/src/turn-envelope.ts` (new)

**Implement:** `KidSafeRequest` schema — see plan.md for full code block.

**Critical notes:**
- Use `z.instanceof(Uint8Array)` for `audio_chunk` — **not** `z.instanceof(Buffer)`. Buffer is Node-only; Uint8Array works in both Node and Expo. Add an inline comment documenting this as a deliberate deviation from architecture.md §5.
- `bearer_hash: z.string().length(64)` — SHA-256 hex is always 64 characters.
- `memory_snippets: z.array(MemorySnippet).max(64)` — Zod enforces the count cap; the 32 KB cap requires `validateMemoryEnvelopeSize` at call site.
- `cue_protocol_version: z.literal(1)` — only literal `1` accepted.

**Intra-package imports:**
```ts
import { Companion, ChildProfile, MemorySnippet } from "./memory.js";
import { RefusalReason } from "./primitives.js";
```

**Acceptance:** File exists; `tsc --noEmit` exits 0.

---

### T-3-02 · Implement `src/sse-response.ts` (P1)

**File:** `packages/shared-types/src/sse-response.ts` (new)

**Implement:** `KidSafeResponse` discriminated union + narrow helper types.

**Implementation note on `.merge()`:** If `z.object({ type: z.literal("cue") }).merge(AnimationCue)` fails to typecheck in Zod 4, fall back to spreading fields manually:
```ts
z.object({
  type:      z.literal("cue"),
  name:      AnimationCueName,
  intensity: z.number().min(0).max(1).default(1),
  delay_ms:  z.int().min(0).max(2000).default(0),
})
```

The merge approach is DRY but the fallback is always correct.

**Intra-package imports:**
```ts
import { AnimationCue, AnimationCueName } from "./animation-cue.js";
import { RefusalReason }                  from "./primitives.js";
```

**Acceptance:** File exists; `tsc --noEmit` exits 0; discriminated union narrows correctly.

---

### T-3-03 · Write tests for `src/__tests__/turn-envelope.test.ts` (P2)

**Test cases (minimum):**
```
✓ Parses a complete valid KidSafeRequest
✗ Rejects session_id that is not a UUID
✗ Rejects audio_chunk that is a string (not Uint8Array)
✗ Rejects audio_chunk that is a Buffer ← verify Uint8Array passes (Buffer extends Uint8Array, so it should)
✗ Rejects memory_snippets array length 65
✗ Rejects unknown activity_mode "homework"
✗ Rejects cue_protocol_version = 2
```

**Note on `z.instanceof(Uint8Array)` in tests:** In Node 22 (where vitest runs), `Buffer` is a subclass of `Uint8Array`, so `z.instanceof(Uint8Array).parse(Buffer.from("x"))` will **succeed**. This is correct and expected — the gateway (Node) may receive a Buffer; the schema accepts it.

**Acceptance:** `vitest --run` exits 0.

---

### T-3-04 · Write tests for `src/__tests__/sse-response.test.ts` (P2)

**Test cases (minimum):**
```
✓ Parses { type: "token", delta: "Hello" } → TokenEvent
✓ Parses { type: "cue", name: "wave", intensity: 0.8, delay_ms: 0 } → CueEvent
✓ Parses { type: "refusal", refusal_reason: "nsfw", copy: "Let's talk about something else" }
✓ Parses { type: "error", code: "E001", message: "Provider unavailable" }
✗ Rejects { type: "unknown_event" }
✗ Rejects { type: "token" } (missing delta field)
✓ TypeScript type narrowing works: switch(event.type) exhaustive check (compile-time)
```

**Acceptance:** `vitest --run` exits 0.

---

### T-3-05 · Update barrel to include Slice 3 (P1)

Add to `src/index.ts`:
```ts
export * from "./turn-envelope.js";
export * from "./sse-response.js";
```

**Acceptance:** `tsc` exits 0.

---

**Slice 3 Checkpoint:**
- [ ] `tsc --noEmit` exits 0
- [ ] `vitest --run` exits 0 (slices 1–3 tests all pass)
- [ ] `tsc` build exits 0

---

## Slice 4 — Provider Interfaces + Final Barrel + Build Green

> **Dependency:** Slices 1 + 2 + 3 must be complete.

### T-4-01 · Implement `src/providers/llm.ts` (P1)

See plan.md for full interface + `LLMOptions` definition.

**Acceptance:** File exists; `tsc --noEmit` exits 0.

---

### T-4-02 · Implement `src/providers/stt.ts` (P1)

See plan.md for full interface + `AudioFormat` type.

**Acceptance:** File exists; `tsc --noEmit` exits 0.

---

### T-4-03 · Implement `src/providers/tts.ts` (P1)

See plan.md for full interface + `TTSOptions` definition.

**Acceptance:** File exists; `tsc --noEmit` exits 0.

---

### T-4-04 · Implement `src/providers/vision.ts` (P1)

See plan.md for full interface definition.

**Acceptance:** File exists; `tsc --noEmit` exits 0.

---

### T-4-05 · Implement `src/providers/moderation.ts` (P1)

See plan.md for full interface + `ModerationResult` definition.

**Acceptance:** File exists; `tsc --noEmit` exits 0.

---

### T-4-06 · Implement `src/providers/index.ts` sub-barrel (P1)

Re-export all provider types using `export type { ... }` syntax (type-only exports — no runtime values).

**Acceptance:** File exists; `tsc --noEmit` exits 0.

---

### T-4-07 · Replace stub barrel `src/index.ts` with full barrel (P1)

Replace the stub `export {};` with the complete barrel from plan.md.

**Check:** All exported names are present in `dist/index.d.ts` after build:
- `KidSafeRequest`, `KidSafeResponse`, `AnimationCue`, `AnimationCueName`
- `RefusalReason`, `IsoTimestamp`
- `Companion`, `ChildProfile`, `MemorySnippet`, `MemoryRecord`, `validateMemoryEnvelopeSize`
- `TokenEvent`, `CueEvent`, `RefusalEvent`, `ErrorEvent`
- `LLMProvider`, `LLMOptions`, `STTProvider`, `AudioFormat`, `TTSProvider`, `TTSOptions`, `VisionProvider`, `ModerationProvider`, `ModerationResult`

**Acceptance:** `tsc` exits 0; `dist/index.d.ts` contains all names above.

---

### T-4-08 · Write `src/__tests__/providers.type-test.ts` compile-level test (P2)

**File:** `packages/shared-types/src/__tests__/providers.type-test.ts` (new)

This file tests TypeScript interface compliance with minimal stub implementations. No vitest `expect()` assertions — the file passes the test runner if it compiles.

**Content:**
```ts
import type {
  LLMProvider, STTProvider, TTSProvider, VisionProvider, ModerationProvider,
} from "../index.js";

// Stub implementations — must compile without type errors.
const _llm: LLMProvider = {
  async *complete(_prompt: string) { yield "tok"; },
};
const _stt: STTProvider = {
  async transcribe(_audio: Uint8Array, _format: "pcm16") { return ""; },
};
const _tts: TTSProvider = {
  async *synthesize(_text: string) { yield new Uint8Array(); },
};
const _vis: VisionProvider = {
  async describe(_image: Uint8Array, _prompt: string) { return ""; },
};
const _mod: ModerationProvider = {
  async moderate(_text: string) {
    return { flagged: false, categories: [] };
  },
};

// Prevent "unused variable" tree-shaking from removing declarations
export { _llm, _stt, _tts, _vis, _mod };
```

**Acceptance:** `vitest --run` exits 0 (file compiles; vitest runs it but no test cases exist — no failures).

---

### T-4-09 · Full integration check (P1)

```bash
pnpm --filter imaginary-friend-shared-types typecheck
pnpm --filter imaginary-friend-shared-types test
pnpm --filter imaginary-friend-shared-types build
```

All three must exit 0.

Additionally verify:
```bash
grep -r "instanceof(Buffer)" packages/shared-types/src/
# → must return empty (no Buffer references)

grep -r "from 'openai'" packages/shared-types/src/
# → must return empty
```

**Acceptance:** All checks pass.

---

**Slice 4 Checkpoint (final):**
- [ ] `tsc --noEmit` exits 0
- [ ] `vitest --run` exits 0 (all 6 test files pass)
- [ ] `tsc` build exits 0, `dist/index.js` + `dist/index.d.ts` present
- [ ] `dist/index.d.ts` exports all 24+ names
- [ ] Zero `z.instanceof(Buffer)` or `openai` imports in `src/`
- [ ] AP-12: zero analytics SDK imports (`pnpm why mixpanel` exits non-zero)

---

## Task Parallelism Notes

| Tasks         | Parallel safe?  | Reason                                              |
|---------------|-----------------|-----------------------------------------------------|
| T-1-02, T-1-03 | ✅ Yes          | No dependency between primitives.ts and animation-cue.ts |
| T-1-04, T-1-05 | ✅ Yes          | Test files for independent schemas                  |
| T-4-01 through T-4-05 | ✅ Yes  | Provider interfaces have no intra-dependency        |
| T-2-01, T-3-xx | ❌ No           | Slice 3 imports from Slice 2 (memory.ts)            |
| T-3-01, T-3-02 | ✅ Yes          | turn-envelope.ts and sse-response.ts do not import each other |
| T-3-03, T-3-04 | ✅ Yes          | Test files for independent schemas                  |

---

## Priority Summary

| Task ID | Priority | Slice | Description                               |
|---------|----------|-------|-------------------------------------------|
| T-1-01  | P1       | 1     | Add vitest devDep + test script           |
| T-1-02  | P1       | 1     | Implement primitives.ts                   |
| T-1-03  | P1       | 1     | Implement animation-cue.ts                |
| T-1-04  | P2       | 1     | Tests: primitives                         |
| T-1-05  | P2       | 1     | Tests: animation-cue                      |
| T-1-06  | P1       | 1     | Update barrel (slice 1)                   |
| T-2-01  | P1       | 2     | Implement memory.ts                       |
| T-2-02  | P2       | 2     | Tests: memory domain                      |
| T-2-03  | P1       | 2     | Update barrel (slice 2)                   |
| T-3-01  | P1       | 3     | Implement turn-envelope.ts                |
| T-3-02  | P1       | 3     | Implement sse-response.ts                 |
| T-3-03  | P2       | 3     | Tests: turn-envelope                      |
| T-3-04  | P2       | 3     | Tests: sse-response                       |
| T-3-05  | P1       | 3     | Update barrel (slice 3)                   |
| T-4-01  | P1       | 4     | Implement providers/llm.ts                |
| T-4-02  | P1       | 4     | Implement providers/stt.ts                |
| T-4-03  | P1       | 4     | Implement providers/tts.ts                |
| T-4-04  | P1       | 4     | Implement providers/vision.ts             |
| T-4-05  | P1       | 4     | Implement providers/moderation.ts         |
| T-4-06  | P1       | 4     | Implement providers/index.ts              |
| T-4-07  | P1       | 4     | Replace stub barrel with full barrel      |
| T-4-08  | P2       | 4     | Type-level test: providers                |
| T-4-09  | P1       | 4     | Full integration check                    |
