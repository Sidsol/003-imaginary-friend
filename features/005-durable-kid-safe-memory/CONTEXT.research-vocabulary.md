# Research Vocabulary — durable-kid-safe-memory

Codebase-grounded terms discovered during blind research of `apps/mobile/**` and `packages/shared-types/**`. File:line evidence in every row.

| Term | Where defined / used | Meaning in this codebase |
|---|---|---|
| **`MemoryRecord`** | `packages/shared-types/src/memory.ts:34-38` | The top-level kid-safe memory aggregate: one `Companion`, one `ChildProfile`, an array of `MemorySnippet`. |
| **`MemorySnippet`** | `packages/shared-types/src/memory.ts:26-32` | A single durable kid-safe memory item with `kind` ∈ `preference | fact | story-state`, optional `expires_at`. |
| **`Companion`** | `packages/shared-types/src/memory.ts:4-10` | The companion persona record. `archetype` ∈ `pip | mochi | violet | sunny | minty`. |
| **`ChildProfile`** | `packages/shared-types/src/memory.ts:12-24` | Optional child traits. **`birthday` is month/day ONLY** (no year — comment cites architecture §6.1). |
| **`memory_envelope`** | `packages/shared-types/src/turn-envelope.ts:11-15` | The on-the-wire substructure inside `KidSafeRequest` carrying companion + child profile + snippets ≤ 64. Distinct from `MemoryRecord` because `child_profile` here is `.partial()`. |
| **`validateMemoryEnvelopeSize(snippets)`** | `packages/shared-types/src/memory.ts:53-56` | Standalone helper enforcing both caps: ≤ 64 entries AND ≤ 32 KB serialised JSON. Must be called explicitly — `KidSafeRequest.parse()` does NOT enforce the byte cap. |
| **`KidSafeRequest`** | `packages/shared-types/src/turn-envelope.ts:4-21` | The POST `/v1/turn` request envelope. Includes `session_id` (uuid), `bearer_hash` (sha-256 hex), `audio_chunk` (Uint8Array), `memory_envelope`, `activity_mode`, `client_caps`. |
| **`KidSafeResponse`** | `packages/shared-types/src/sse-response.ts:5-31` | The SSE event union from the gateway: `token | cue | refusal | error`. |
| **`bearer_hash`** | `packages/shared-types/src/turn-envelope.ts:6` | `z.string().length(64)` — SHA-256 hex digest of the bearer token (inline comment). |
| **`RefusalReason`** | `packages/shared-types/src/primitives.ts:14-24` | Structured reasons a turn may be refused. Includes the load-bearing `"memory_envelope_too_large"` (line 22). |
| **`IsoTimestamp`** | `packages/shared-types/src/primitives.ts:7` | `z.string().datetime({ offset: true })`. Used for `created_at` / `expires_at`. Rejects bare `YYYY-MM-DD`. |
| **`AnimationCue` / `AnimationCueName`** | `packages/shared-types/src/animation-cue.ts:4-23` | 7-name cue protocol: `float, pop, wave, slide, ripple, pulse, shimmer`. Adjacent to memory but distinct. |
| **`LLMProvider` / `STTProvider` / `TTSProvider` / `VisionProvider` / `ModerationProvider`** | `packages/shared-types/src/providers/*.ts` | Provider interface barrel — concrete impls live in `apps/gateway` (out of scope for this research). |
| **`useIdleFloat`** | `apps/mobile/src/hooks/useIdleFloat.ts:17-53` | The lone existing custom hook on mobile. Idle vertical-float animation respecting `AccessibilityInfo.isReduceMotionEnabled`. Adjacent — only relevance is "this is the only hook pattern in the codebase to mimic". |
| **`motion.{floatDuration,rippleDuration,pulseDuration}`** | `apps/mobile/src/theme/theme.ts:78-82` | Named-export plain object (NOT a Restyle variant key). Style precedent for any future "module-scope tuning constants" the persistence feature might want. |
| **`AP-12` / dep-allowlist** | `apps/mobile/scripts/check-dep-allowlist.mjs:17` (comment) | Hard rule prohibiting analytics / telemetry / crash-reporting SDKs. Enforced by `pnpm dep-allowlist`. Mentioned by name in comments throughout the script. |
| **`OQ-09`** | `apps/mobile/src/hooks/useIdleFloat.ts:15` (comment); `src/__tests__/smoke.test.tsx:71` | An open-question / CI-gate tag carried over from the design-system feature; jargon worth recognising in PR / spec discussions. |
| **`NF-4`** | `apps/mobile/src/hooks/useIdleFloat.ts:15` (comment) | Non-functional requirement tag referenced for the 60 fps device-level validation pattern (Profiler/Flipper). |
| **`Reviewer Finding [medium]`** | `apps/mobile/scripts/check-dep-allowlist.mjs:17` (comment) | In-repo idiom for "a code-review finding that forced this rule". Useful jargon when grepping. |
| **`expo-router/entry`** | `apps/mobile/package.json:5` | The `main` field. Important to know — `expo-router/entry` is what calls `SplashScreen.preventAutoHideAsync()`, which is why `_layout.tsx:16` explicitly does NOT call it again. |
| **`SQLiteOpenOptions`** | `expo-sqlite/build/NativeDatabase.d.ts:25-50` (third-party but referenced for any DB code) | Open-options shape: `enableChangeListener`, `useNewConnection`, `libSQLOptions`. **No `journalMode` field** — WAL must be set via `PRAGMA`. |
| **`defaultDatabaseDirectory`** | `expo-sqlite/build/SQLiteDatabase.d.ts` (third-party) | The platform's default DB-file directory (≈ `${FileSystem.documentDirectory}SQLite/`). Relevant for "delete all kid data" flows. |
| **`bundledExtensions`** | `expo-sqlite/build/SQLiteDatabase.d.ts` (third-party) | Pre-bundled SQLite extensions (`sqlite-vec` being the notable one) addable via `loadExtensionAsync`. Out of scope today but flagged for future semantic-recall. |
