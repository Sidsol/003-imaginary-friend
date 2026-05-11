# Research: durable-kid-safe-memory (blind)

<!-- CRISPY Phase R — blind codebase analysis of apps/mobile + packages/shared-types.
     Author: crispy-research. Performed without reading spec.md / CONTEXT.md /
     architecture.md / vision.md / feature-map.md (blindness preserved).
     Inherited domain context: ../../domain-research.md (not re-derived here). -->

## Architecture Overview

Monorepo: `pnpm@9.15.9` + `turbo@^2.9.12`, workspaces declared in
`pnpm-workspace.yaml` as `apps/*` and `packages/*`. The two workspaces in scope
for this feature are:

| Workspace | Role | Test runner | Module system |
|---|---|---|---|
| `apps/mobile` (`imaginary-friend-mobile`) | Expo SDK ~54 / RN 0.81.5 client | `jest` 29 + `jest-expo` ~54 | CJS-style RN (no NodeNext) |
| `packages/shared-types` (`imaginary-friend-shared-types`) | Zod schemas + provider interfaces | `vitest` 2 | ESM `NodeNext`, compiled to `dist/` |

`apps/mobile` consumes the shared package via `"imaginary-friend-shared-types": "workspace:*"` (`apps/mobile/package.json:28`); Metro is wired for the workspace via `metro.config.js:8-14` (`watchFolders` → repo root, `nodeModulesPaths` → root `node_modules`). Mobile entry point is `expo-router/entry` and uses Expo Router 6 file-based routing (`apps/mobile/app/_layout.tsx`, `apps/mobile/app/(root)/index.tsx`, `apps/mobile/app/(root)/gallery.tsx`).

The repo's only currently-implemented features (per directory contents and shared-types tests) are **feature 001 (shared-types schemas)** and **feature 002 (mobile design-system + idle-float)**. There is **no client-side networking, no persistence layer, no crypto, and no `/v1/turn` envelope-builder code anywhere in `apps/mobile`** as of this scan — the entire `src/` tree is design-system primitives + one Reanimated hook. The shared `KidSafeRequest` schema is the only piece of envelope contract present, and it lives in `packages/shared-types`.

The repository runs an explicit **dep-allowlist gate** (`apps/mobile/scripts/check-dep-allowlist.mjs`) that scans the full pnpm transitive closure and exits 1 if any analytics / telemetry / crash-reporting SDK is found (Sentry, Mixpanel, Amplitude, PostHog, Segment, Firebase Analytics, Heap — see `FORBIDDEN_PATTERNS` on lines 18–30). This is enforced as `pnpm dep-allowlist` and is referenced as "AP-12" + "Reviewer Finding [medium]" in the script header. Any new dependency added by future persistence/redaction work must clear this gate.

## Current Mobile Surface (apps/mobile)

### Source tree (`apps/mobile/src/`)

```
src/
├── components/
│   ├── FloatingCompanion.tsx          # Reanimated wrapper around useIdleFloat
│   ├── GalleryCompanionsSection.tsx   # /gallery showcase
│   ├── GalleryPrimitivesSection.tsx   # /gallery showcase
│   ├── Text.tsx                       # Restyle text with maxFontSizeMultiplier=1.5
│   ├── companions/                    # 5 SVG companions: Pip/Mochi/Violet/Sunny/Minty
│   └── primitives/                    # ContentClamp / FrostedCard / GradientBackground
├── hooks/
│   └── useIdleFloat.ts                # Reanimated 4 hook; respects AccessibilityInfo
├── theme/
│   ├── index.ts                       # Barrel: theme, motion, companionPalettes
│   ├── theme.ts                       # Restyle createTheme(...) + motion constants
│   └── palettes.ts                    # Hex source-of-truth + activity/surface/text tokens
└── __tests__/
    └── smoke.test.tsx                 # Theme tokens + 5-companion mount + Reanimated mock
```

### Routes (`apps/mobile/app/`)

- `_layout.tsx:34-42` — root `<GestureHandlerRootView><SafeAreaProvider><ThemeProvider><Stack />`. No persistence/provider injection yet.
- `(root)/index.tsx` — single floating Pip companion on a gradient.
- `(root)/gallery.tsx` — design-system gallery.

### Wiring missing on mobile (confirmed by grep)

A repository-wide grep across `apps/mobile/**` for any of `sqlite | openDatabase* | SQLite | expo-crypto | expo-secure-store | randomUUID | getRandomValues | uuid | fetch( | bearer | sha256 | hash | TextEncoder | Date.now | toISOString` returned **zero hits in source files** — every match was in `package.json` / `app.json` / dep-allowlist comments. This means:

| Subsystem | Status on mobile |
|---|---|
| SQLite open / migration code | **absent** (only declared in `app.json:30-33` plugins + `package.json:26`) |
| UUID generator (v4 or v7) | **absent** — no `uuid`, no `expo-crypto`, no `react-native-get-random-values` |
| Secure storage / keychain | **absent** — no `expo-secure-store` |
| SHA-256 / bearer-hash helper | **absent** |
| Network client (`fetch`, axios) | **absent** — no `/v1/turn` POST anywhere |
| Envelope builder (`KidSafeRequest` constructor) | **absent** — schema exists but no producer code |
| Redactor / PII filter | **absent** — no regex, no allow-list, no `redact()` helper |
| State store (e.g., Zustand store for memory) | **absent** despite `zustand@^5.0.13` being installed |
| React Query / data layer | **`@tanstack/react-query@^5.100.9` installed but unused** |
| Provider injection point | **absent** — root layout has no provider context for db/network/crypto |

The mobile workspace is therefore a **clean slate** for any persistence + envelope work — there is no legacy code to migrate, no schema versions to evolve from, and no existing provider context to extend.

## Shared-Types Schemas Available

Source of truth for the memory domain on the client is `packages/shared-types/src/memory.ts`. Every entity the orchestrator named is already implemented as a Zod 4 schema (`zod@^4.4.3`):

| Schema | File:Line | Shape |
|---|---|---|
| `Companion` | `memory.ts:4-10` | `{ id: uuid, archetype: enum(pip/mochi/violet/sunny/minty), display_name: string≥1, accent_overrides?: Record<string,string>, created_at: IsoTimestamp }` |
| `ChildProfile` | `memory.ts:12-24` | `{ first_name?, birthday?: { month: 1-12, day: 1-31 } (NO year — comment cites "architecture.md §6.1"), favorite_color?, favorite_toy?, interests: string[] (default []) }` |
| `MemorySnippet` | `memory.ts:26-32` | `{ id: uuid, kind: enum(preference/fact/story-state), content: string, created_at: IsoTimestamp, expires_at: IsoTimestamp \| null }` |
| `MemoryRecord` | `memory.ts:34-38` | `{ companion: Companion, child_profile: ChildProfile, memory_snippets: MemorySnippet[] }` |
| `validateMemoryEnvelopeSize(snippets)` | `memory.ts:53-56` | Returns `true` iff `length ≤ 64 AND JSON.stringify(snippets).length ≤ 32_768` |
| `KidSafeRequest` | `turn-envelope.ts:4-21` | `{ session_id: uuid, bearer_hash: string.length(64) (SHA-256 hex), audio_chunk: Uint8Array, audio_format: pcm16/opus/aac, memory_envelope: { companion, child_profile (partial), memory_snippets ≤ 64 }, activity_mode: story/math/learning/play/open-chat, client_caps: { cue_protocol_version: literal 1, accepts_audio_format: string[] } }` |
| `KidSafeResponse` | `sse-response.ts:5-31` | Discriminated union: `token` / `cue` / `refusal` / `error` |
| `RefusalReason` | `primitives.ts:14-24` | Enum including the load-bearing `"memory_envelope_too_large"` (line 22) |
| `IsoTimestamp` | `primitives.ts:7` | `z.string().datetime({ offset: true })` — requires offset (rejects bare `YYYY-MM-DD`, confirmed by `primitives.test.ts:55-57`) |
| `AnimationCueName` / `AnimationCue` | `animation-cue.ts` | 7-name enum (`float/pop/wave/slide/ripple/pulse/shimmer`) |

Provider interfaces (`packages/shared-types/src/providers/`):

- `LLMProvider.complete()` returns `AsyncIterable<string>` (`llm.ts:14-16`)
- `STTProvider.transcribe()` (`stt.ts:9-11`)
- `TTSProvider.synthesize()` returns `AsyncIterable<Uint8Array>` (`tts.ts:13-15`)
- `VisionProvider.describe()` (`vision.ts:7-9`)
- `ModerationProvider.moderate()` returns `ModerationResult { flagged, categories[], scores? }` (`moderation.ts:13-15`)

Notable contract details:

- **`KidSafeRequest.audio_chunk` is `z.instanceof(Uint8Array)`** (`turn-envelope.ts:9` with an explicit `// DEVIATION from architecture.md §5` comment at line 7) — chosen because `Buffer` is Node-only and the schema must validate in the Expo/RN runtime. `turn-envelope.test.ts:89-94` documents that Node `Buffer` is accepted (`Buffer extends Uint8Array`).
- **`memory_envelope.child_profile` is `ChildProfile.partial()`** (`turn-envelope.ts:13`) — so on the wire every field including `interests` is optional even though the standalone `ChildProfile` schema defaults `interests` to `[]`.
- **`memory_snippets` is hard-capped at 64** at the schema level (`turn-envelope.ts:14`). The 32 KB cap is **NOT** enforced by `KidSafeRequest`; it is only available via the standalone helper `validateMemoryEnvelopeSize(...)`. Any envelope builder must call this helper explicitly to catch the size dimension — Zod parsing alone will not catch a 64-item × 600-byte over-cap envelope.
- **`bearer_hash` is a `length(64)` string** — interpreted by tests (`turn-envelope.test.ts:6`) and the inline comment as a SHA-256 hex digest. No code currently generates this on mobile.
- **`session_id` is `z.uuid()`** in Zod 4, which accepts any RFC-4122 UUID variant (v1/v3/v4/v5/v6/v7/v8). The schema does NOT force v7. If chronologically-sortable IDs are wanted, the producer must commit to v7 — the schema will not police it.
- `IsoTimestamp` requires `{ offset: true }`, so `new Date().toISOString()` (which emits `Z`) is compliant, but a plain `"2026-05-10"` will fail.

## Persistence Story (expo-sqlite v16 — API specifics, async vs sync, WAL config)

### Installed version & wiring

- `apps/mobile/package.json:26` → `"expo-sqlite": "~16.0.10"` (resolved: `16.0.10`, released 2025-12-05 per upstream CHANGELOG.md).
- `apps/mobile/app.json:30-33` → the `expo-sqlite` config plugin is enabled in `plugins: ["expo-router", "expo-sqlite"]`. This is required for the native module to ship in the dev/prod build under New Architecture (`app.json:10` has `"newArchEnabled": true`).
- **Zero source code uses the module yet** (grep confirmed). This feature is greenfield against an already-installed-but-untouched dependency.

### v16.0.0 public API (from `build/SQLiteDatabase.d.ts` and `build/NativeDatabase.d.ts`)

The **v16 surface is dominated by the modern class-based async API** (the v14 `WebSQL.openDatabase` shape has been gone for several releases). The relevant public symbols are:

```ts
// from expo-sqlite (resolved 16.0.10)
function openDatabaseAsync(name: string, options?: SQLiteOpenOptions, directory?: string): Promise<SQLiteDatabase>;
function openDatabaseSync (name: string, options?: SQLiteOpenOptions, directory?: string): SQLiteDatabase;
function deleteDatabaseAsync(name: string, directory?: string): Promise<void>;
function deleteDatabaseSync (name: string, directory?: string): void;
function deserializeDatabaseAsync(data: Uint8Array, options?: SQLiteOpenOptions): Promise<SQLiteDatabase>;
function backupDatabaseAsync({ sourceDatabase, destDatabase, ... }): Promise<void>;
const defaultDatabaseDirectory: string;
const bundledExtensions: Record<string, { libPath: string; entryPoint: string } | undefined>;

class SQLiteDatabase {
  databasePath: string;
  options: SQLiteOpenOptions;

  // Lifecycle
  closeAsync(): Promise<void>;
  isInTransactionAsync(): Promise<boolean>;

  // Schema / bulk DDL
  execAsync(source: string): Promise<void>;  // raw multi-stmt — NOT parameterised, no escaping

  // Parameterised
  runAsync<T>(source, params | ...): Promise<SQLiteRunResult>;
  getFirstAsync<T>(source, params | ...): Promise<T | null>;
  getAllAsync<T>(source, params | ...): Promise<T[]>;
  getEachAsync<T>(source, params | ...): AsyncIterableIterator<T>;
  prepareAsync(source: string): Promise<SQLiteStatement>;

  // Transactions
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
  withExclusiveTransactionAsync(task: (txn: Transaction) => Promise<void>): Promise<void>;

  // Serialisation / backup / extensions
  serializeAsync(databaseName?: string): Promise<Uint8Array>;
  loadExtensionAsync(libPath: string, entryPoint?: string): Promise<void>;  // android/ios/macos/tvos only
  createSessionAsync(dbName?: string): Promise<SQLiteSession>;

  // Sync mirrors of all of the above (execSync, runSync, getAllSync, ...)
  // — flagged in upstream JSDoc as "can block the JavaScript thread and affect performance".
}
```

`SQLiteOpenOptions` (`NativeDatabase.d.ts:25-50`):

```ts
interface SQLiteOpenOptions {
  enableChangeListener?: boolean;   // default false; required for addDatabaseChangeListener
  useNewConnection?: boolean;       // default false; bypasses the per-name connection cache
  finalizeUnusedStatementsBeforeClosing?: boolean;  // default true (hidden)
  libSQLOptions?: { url, authToken, remoteOnly? };  // libSQL remote sync — not in scope here
}
```

### WAL / journal-mode posture

**There is no `journalMode` option on `SQLiteOpenOptions`.** WAL mode must be enabled by issuing `PRAGMA journal_mode = WAL;` (and typically `PRAGMA foreign_keys = ON;` and `PRAGMA synchronous = NORMAL;`) **manually via `execAsync()` immediately after `openDatabaseAsync`**. This is the canonical pattern in the expo-sqlite v15/v16 docs and is the migration path used by every other v16 consumer. The grep confirmed no such PRAGMA call exists anywhere in `apps/mobile` today — whoever implements persistence first must add it.

### API drift vs older releases (relevant to anyone porting examples)

- The v14 `WebSQL`-shaped `db.transaction(tx => tx.executeSql(...))` API is **gone**. Any tutorial / blog post / example older than mid-2024 will not compile against 16.0.10.
- `withExclusiveTransactionAsync(task)` passes a `txn` object — **inside the exclusive block, all queries must use `txn.runAsync(...)` etc., not the outer `db.*`** (`SQLiteDatabase.d.ts:107-110`), otherwise concurrent writers can interleave. The non-exclusive `withTransactionAsync` does NOT pass a txn handle — its body is racey with other async queries by design (see upstream JSDoc on line 75-90).
- `runAsync` / `getAllAsync` / `getFirstAsync` accept **either** an array OR variadic positional OR a `{$named: value}` object (`SQLiteDatabase.d.ts` overload triples and `paramUtils`). Named parameters use the `$name` prefix — pure `:name` style is not idiomatic on the v16 binding.
- v16.0.0 (2025-08-13) added `loadExtensionAsync` + a pre-bundled `sqlite-vec` extension and dropped a `localStorage` drop-in (`expo-sqlite/localStorage/install`). v16.0.9 (2025-11-03) fixed Android 16 KB page-size crashes under `useSQLCipher`. None of these are relevant to a plain text-table feature but `sqlite-vec` is on the table for any future semantic-recall extension.
- `defaultDatabaseDirectory` is exported as a constant — DB files default to `${FileSystem.documentDirectory}SQLite/`. Important for any "wipe on parental delete" requirement: deleting the database file requires `deleteDatabaseAsync(name)` (or `FileSystem.deleteAsync` against the resolved path).

### Sync vs async on RN / Hermes

The async API runs the SQLite work on a native thread and does NOT block the JS thread; the sync API runs on the JS thread and is explicitly warned against ("can block the JavaScript thread and affect performance") in upstream JSDoc on every `*Sync` method. **For any non-trivial write path the async API is mandatory** on RN under Hermes. The sync API is realistically only justified for tiny one-shot reads during boot (e.g., a single-row settings fetch).

## Test Infrastructure

### apps/mobile — jest

- Runner: `jest@^29.7.0` + `jest-expo@~54.0.7` (preset is `jest-expo`, see `jest.config.js:2`).
- `setupFiles: ['<rootDir>/jestSetup.ts']` (`jest.config.js:3`).
- `jestSetup.ts:4-24` mocks `react-native-reanimated` because the real v4 module triggers `react-native-worklets` native init that fails outside the device runtime. `jest.mock('react-native-worklets', () => ({}))` follows. **This means any test that exercises Reanimated worklet code paths gets only stubs** — the mocked `useSharedValue`, `useAnimatedStyle`, `withRepeat`, `withSequence`, `withTiming` all return identity values.
- `transformIgnorePatterns` (`jest.config.js:6-13`) is bespoke for the pnpm flat virtual store — it whitelists `react-native | @react-native | expo | @expo | @expo-google-fonts | @react-navigation | react-native-svg | react-native-reanimated | react-native-worklets | react-native-gesture-handler | react-native-safe-area-context | @shopify/restyle` for transformation. **Any new dependency that ships untranspiled ESM (e.g., a UUID library) must be added to this list or it will throw `SyntaxError: Unexpected token export` under jest.**
- `pnpm test` runs `jest --passWithNoTests` (`package.json:13`), so absence of tests does not fail CI.
- Library: `@testing-library/react-native@^12.9.0` + `react-test-renderer@19.1.0`.
- Existing test surface: only `src/__tests__/smoke.test.tsx` (theme + companion-mount checks).
- **There is no fake-timers config, no `jest.useFakeTimers()` default, and no SQLite mock.** A persistence test suite will need its own `jest.mock('expo-sqlite', ...)` (the real module requires the native binding).

### packages/shared-types — vitest

- Runner: `vitest@^2.0.0`, executed as `pnpm test` → `vitest --run`.
- Tests live under `src/__tests__/`: `animation-cue.test.ts`, `memory.test.ts`, `primitives.test.ts`, `providers.type-test.ts`, `sse-response.test.ts`, `turn-envelope.test.ts`.
- `providers.type-test.ts` is a **compile-time check** masquerading as a test file — if it compiles, the provider interfaces are satisfied by stub implementations. Worth knowing if anyone touches the provider barrel.
- Vitest imports use the `.js` extension (`from "../memory.js"`) because `tsconfig.json` declares `"module": "NodeNext"` and ESM resolution requires explicit extensions.

### Cross-package test asymmetry — note

`apps/mobile` uses jest; `packages/shared-types` uses vitest. Any utility that needs to run in BOTH (e.g., a `buildEnvelope()` helper imported by mobile) must be authored in a way that's compatible with both runners. The easiest path is to put the pure logic in `shared-types` (vitest) and only the RN-bound caller (storage, network) in mobile (jest) — which already matches the package boundaries.

## TypeScript / Strictness Posture

| Workspace | tsconfig | Key flags |
|---|---|---|
| Root | `package.json` declares `typescript@5.6` as devDep | n/a — root has no `tsconfig.json` |
| `apps/mobile/tsconfig.json` | extends `expo/tsconfig.base` | `strict: true` (lines 3-5) |
| `packages/shared-types/tsconfig.json` | standalone | `target: ES2022`, `module: NodeNext`, `moduleResolution: NodeNext`, `strict: true`, `declaration: true`, `outDir: dist`, `esModuleInterop: true`, `skipLibCheck: true`, `forceConsistentCasingInFileNames: true` |

Mobile uses TS `~5.9.2` (dev dep), shared-types uses TS `5.6` (root + own dev dep). Strict mode is on everywhere, but the mobile tsconfig only adds `strict: true` on top of `expo/tsconfig.base` — it does NOT explicitly enable `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, or `noImplicitOverride` at the workspace level. Anything in those buckets relies on whatever the Expo base ships.

`pnpm typecheck` on mobile is `tsc --noEmit` (`package.json:11`).

## Dep Allowlist & Scripts

`apps/mobile/scripts/check-dep-allowlist.mjs` (118 lines, no carve-outs) scans:
1. `apps/mobile/node_modules/*` (direct + hoisted entries).
2. `<repo-root>/node_modules/.pnpm/*` (full transitive closure across the whole workspace).

…and exits 1 if any package name matches the regex set on lines 18–30. `@sentry/react-native` is explicitly listed as fully prohibited per the comment on line 29. Run via `pnpm dep-allowlist`. **A future persistence/redaction feature CAN safely add `expo-crypto`, `expo-secure-store`, or `react-native-quick-crypto` without tripping this gate — none of those names match the forbidden patterns.** A UUID lib like `uuid` is also fine (the existing transitive `uuid@7.0.3` / `uuid@11.1.1` pull-ins from Expo tooling already pass).

Mobile scripts (`apps/mobile/package.json:6-15`):

```
start            expo start
android          expo start --android
ios              expo start --ios
web              expo start --web
typecheck        tsc --noEmit
lint             eslint . --ext .ts,.tsx --max-warnings 0
test             jest --passWithNoTests
dep-allowlist    node scripts/check-dep-allowlist.mjs
```

ESLint config (`apps/mobile/.eslintrc.js`): extends `expo`, `plugin:@typescript-eslint/recommended`, `plugin:react-hooks/recommended`. `--max-warnings 0` means even a stray `no-unused-vars` will fail CI.

Root scripts (`package.json:11-17`) use `turbo run <build|dev|lint|test|typecheck>`, so each workspace's local scripts are the canonical entrypoints.

## Notable Gaps / Risks for any future persistence + redaction + envelope work

| # | Severity | Risk |
|---|---|---|
| G1 | **high** | **No SQLite code, no migration framework, no PRAGMA setup exists on mobile.** Whoever writes the first `openDatabaseAsync` call also owns: schema versioning (`PRAGMA user_version`), `journal_mode = WAL`, `foreign_keys = ON`, `synchronous = NORMAL`, and a `withExclusiveTransactionAsync` pattern for writes. None of this is a "tweak the existing scaffold" job — it's greenfield. |
| G2 | **high** | **No UUID generator is installed or wired.** `KidSafeRequest.session_id` and `Companion.id` / `MemorySnippet.id` are all `z.uuid()`. RN/Hermes does NOT ship `crypto.randomUUID()` out of the box — calling it throws unless polyfilled. The available options are (a) `expo-crypto` → `Crypto.randomUUID()` (returns a v4), (b) `uuid` npm pkg + `react-native-get-random-values` polyfill, or (c) a hand-rolled v7 if monotonic ordering is wanted. The shared-types schema does NOT enforce a specific UUID version. |
| G3 | **high** | **No SHA-256 helper exists.** `KidSafeRequest.bearer_hash` is a `length(64)` string interpreted as a SHA-256 hex digest (per `turn-envelope.test.ts:6` and the inline comment on `turn-envelope.ts:6`). Hermes has no built-in `crypto.subtle.digest`. Realistic options: `expo-crypto`'s `Crypto.digestStringAsync(SHA256, value, { encoding: HEX })`, or `react-native-quick-crypto`. Either requires a new dependency. |
| G4 | **high** | **No redaction / PII utility exists.** Grep for `redact`, `PII`, regex utilities, allow-list strings, or any imperative filter under `apps/mobile/**` returns zero hits. Any "scrub before persist" or "scrub before envelope" requirement starts from nothing. **Hermes regex caveat:** Hermes does NOT support lookbehind assertions or named capture groups in all RN releases — RN 0.81 / Hermes 0.12 added named groups, but lookbehind is still flaky. Redactor regex authors should stick to `(?:...)` non-capturing groups and forward lookahead only, and unit-test on a Hermes runtime, not just Node. |
| G5 | **high** | **`validateMemoryEnvelopeSize` is NOT called by `KidSafeRequest` parsing.** `KidSafeRequest.memory_envelope.memory_snippets.max(64)` catches the count cap, but the 32 KB serialised-size cap is only checked by the standalone helper in `memory.ts:53-56`. Any envelope-builder must call this helper explicitly and emit the `memory_envelope_too_large` `RefusalReason` itself — if it forgets, the gateway will see an over-cap envelope. |
| G6 | medium | **`KidSafeRequest.audio_chunk = z.instanceof(Uint8Array)` deviates from the architecture spec** (explicit comment on `turn-envelope.ts:7-8`). The deviation is correct for RN (no Node `Buffer`), but any envelope builder that accidentally passes a Node `Buffer` view on web or in tests will pass on Node (`Buffer extends Uint8Array`) and may surface surprises on a device. |
| G7 | medium | **No client-side networking primitive (fetch wrapper, retry, timeout, SSE parser) exists.** The shared `KidSafeResponse` discriminated union models the four SSE event types (`token`/`cue`/`refusal`/`error`) but there is no code that consumes an SSE stream. RN `fetch` does NOT support `EventSource`; a future POST `/v1/turn` SSE consumer will need either a hand-rolled `ReadableStream` reader or a lib (none currently installed). This is adjacent to memory work, not blocking it, but worth flagging. |
| G8 | medium | **Test runner asymmetry (jest in mobile, vitest in shared-types).** A pure helper authored once can run in both but must avoid runner-specific APIs (`jest.fn()` vs `vi.fn()`, fake-timer differences, `jest.mock` vs `vi.mock`). Easiest is to keep pure logic in `shared-types` (vitest) and RN-bound code in mobile (jest). |
| G9 | medium | **`jest.config.js` `transformIgnorePatterns` is closed over a specific allow-list.** Adding a new ESM dep (e.g., `uuid@11`) will break jest unless added to the regex on lines 7–12. Currently `uuid` is NOT on the list. |
| G10 | medium | **`SQLiteDatabase` connection cache is global per database-name.** `openDatabaseAsync('memory.db')` called twice returns the SAME connection unless `useNewConnection: true` is set (`NativeDatabase.d.ts:38-42`). A "wipe + recreate" code path must `closeAsync()` first or pass `useNewConnection`, otherwise tests + parental-delete flows will share state. |
| G11 | low | **No provider context exists in `app/_layout.tsx`.** A future "database client provided to all screens" injection requires editing `_layout.tsx` — there is no `<DatabaseProvider>` or React Query `<QueryClientProvider>` mounted today (despite `@tanstack/react-query` being installed). |
| G12 | low | **`z.uuid()` is permissive about UUID version.** If the spec wants monotonic / sortable IDs (UUID v7), the producer must implement v7 itself and add a brand check — Zod will accept v1–v8 silently. |
| G13 | low | **No `Crypto.getRandomValues` polyfill.** Even setting up `uuid@11` would require importing `react-native-get-random-values` BEFORE the first `uuid` call, idiomatically in `app/_layout.tsx` or a polyfill module loaded by Metro. Easy to miss. |
| G14 | low | **`@tanstack/react-query@^5.100.9` and `zustand@^5.0.13` are installed but unused.** Any state-management decision for memory should consider whether these are intended platforms or whether they're carry-over from scaffolding. |
| G15 | low | **`expo-sqlite/kv-store` exists** (separate `kv-store.js` + `kv-store.d.ts` files at the package root) — an AsyncStorage-style key-value API backed by SQLite. Not used today, but worth knowing for any "stash a small piece of state" sub-requirement; saves writing a one-table SQL wrapper. |

## Recommendations (blind — based only on code patterns)

1. **Open the database once via `openDatabaseAsync(name, opts, directory?)` inside a singleton module** (e.g., `src/persistence/db.ts`) and immediately issue `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL;` via `execAsync`. Mirror the package boundary: keep `db.ts` mobile-only; let pure SQL string constants and row-shape codecs live anywhere.
2. **Use `withExclusiveTransactionAsync(async (txn) => ...)` for any multi-statement write** (insert snippet + bump `user_version`; companion + child-profile cohabitation; bulk migration). Crucially, use the `txn` handle inside the callback, not the outer `db.*` — otherwise concurrent writes can interleave (per upstream JSDoc on `SQLiteDatabase.d.ts:90-110`).
3. **Treat the SQLite schema as a separate `user_version`-tagged migration ladder.** `expo-sqlite` ships no migration helper; the canonical pattern is `SELECT user_version FROM pragma_user_version` then a `switch` of `execAsync(`CREATE TABLE …`); execAsync('PRAGMA user_version = 1')` blocks. Build this in feature 1.
4. **Add `expo-crypto` for both UUID generation (`Crypto.randomUUID()` → v4) AND SHA-256 hashing (`Crypto.digestStringAsync(...)`)** — single dependency covers both gaps G2 and G3 and is officially blessed by Expo SDK 54. It passes the dep-allowlist regex. If UUID v7 is mandated by spec, add a tiny in-repo `uuidV7()` and stop using `randomUUID`.
5. **Author a pure `buildEnvelope(input): KidSafeRequest` in `packages/shared-types`** (so vitest runs it) that wraps `validateMemoryEnvelopeSize(snippets)` and throws / returns a tagged-union error when the 32 KB cap is exceeded. Then call from mobile with the RN-bound bits (audio bytes, bearer hash). This avoids the G5 footgun where Zod parsing alone does not catch the byte-size cap.
6. **Author the redactor in `packages/shared-types` too**, using only ASCII-safe regex without lookbehind, so it runs identically under vitest (Node) and jest+RN+Hermes. Unit-test on the actual device runtime at least once before declaring done (G4 Hermes regex caveat).
7. **Add an `expo-sqlite` jest mock** at `apps/mobile/__mocks__/expo-sqlite.ts` (or in `jestSetup.ts`) returning an in-memory map-backed fake `SQLiteDatabase` shape. The native binding cannot load under jest; without a mock, any persistence test fails at `openDatabaseAsync`.
8. **If a new ESM dependency is added** (e.g., `uuid@11`), append it to `transformIgnorePatterns` in `jest.config.js:6-13` in the same PR, otherwise jest will explode at parse time (G9).
9. **Wire a `<DatabaseProvider>` (or simply export the singleton db getter) and mount it in `app/_layout.tsx`** alongside the existing `<ThemeProvider>` so screens can `await getDb()` lazily. If `@tanstack/react-query` is the intended data layer, also mount `<QueryClientProvider>` at the same place — currently neither is mounted.
10. **Add `import 'react-native-get-random-values';` at the very top of `app/_layout.tsx`** (or whichever module is the proven first import) if and only if a non-`expo-crypto` UUID path is chosen — this is the only way to make `crypto.getRandomValues` available before `uuid` is imported (G13). Preferred path: stay with `expo-crypto` and skip the polyfill.
11. **Do NOT introduce `@sentry/react-native` or any analytics SDK** for "memory observability" — the dep-allowlist will fail CI. Use plain `console.warn`/`console.error` for diagnostic output during dev, gated behind `__DEV__`.
12. **Consider `expo-sqlite/kv-store` for small singleton state** (e.g., "do we have a Companion yet?", schema version, last sync timestamp) — saves writing a one-table SQL wrapper (G15).
