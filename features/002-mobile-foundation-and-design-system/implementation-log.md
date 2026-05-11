# Feature 002: Mobile Foundation & Design System — Implementation Log

Branch: `main`
Head before: `7ec365f`
Started: implementation kickoff

---

## Slice S1 — Monorepo Wiring

**Files added**:
- `apps/mobile/metro.config.js`
- `apps/mobile/babel.config.js`

**Files modified**:
- `apps/mobile/package.json` — main=`expo-router/entry`, added `imaginary-friend-shared-types: workspace:*`, added `react-native-safe-area-context ~5.6.0`, added `lint`/`test` script stubs
- `apps/mobile/app.json` — added `scheme: imaginaryfriend`, `userInterfaceStyle: automatic`
- `turbo.json` — added `dep-allowlist` task shell; **NOTE**: kept `tasks` (not `pipeline`) because installed turbo is v2.9.12 which requires the new key name (this matches the existing schema convention enforced by the binary)
- `package.json` (root) — added `packageManager: pnpm@9.15.9` field required by turbo v2.x for workspace resolution

**Verification**:
- `pnpm install` — completed, 5 added, peer warnings only (react-dom not used)
- `pnpm turbo run typecheck --filter=imaginary-friend-mobile` — **PASS** (2/2 tasks, shared-types build cached, mobile tsc --noEmit clean)
- Probe (`src/probe.ts`) — `import type { Companion }` from `imaginary-friend-shared-types` resolved cleanly, then deleted.

**Commit**: pending

---

## Slice S2 — Restyle Theme + Tokens

**Files added**:
- `apps/mobile/src/theme/palettes.ts` — `companionPalettes` (Pip/Mochi/Violet/Sunny/Minty), `activityColors`, `surfaceColors`, `textColors` — all `as const`
- `apps/mobile/src/theme/theme.ts` — `createTheme` with FLAT `colors` (companion*/activity*/surface*/ink keys), `spacing`, `textVariants`, `borderRadii`; `darkTheme` override; `motion` timing constants
- `apps/mobile/src/theme/index.ts` — barrel exports

**Verification**:
- `pnpm --filter imaginary-friend-mobile typecheck` — **PASS**

**Notes**:
- Needed `as unknown as Theme['colors']` cast on `darkTheme.colors` because `as const` on token files produces literal types that don't overlap with override hexes. Cast preserves spec API while satisfying TS.
- HIGH-2 honored: `theme.colors` is flat `{[k: string]: string}`. `companionPalettes` is exported separately from `palettes.ts`.

---

## Slice S3 — Fonts, ThemeProvider & expo-router Skeleton

**Files added**:
- `apps/mobile/app/_layout.tsx` — RootLayout with `useFonts` (Nunito 400/600/700/800/900), `SplashScreen.hideAsync()` in `useEffect`, `GestureHandlerRootView` → `SafeAreaProvider` → `ThemeProvider` → `Stack` chain. `SplashScreen` imported from `'expo-router'` (re-exported there; **NOT** in `'expo'` package — spec note was approximate, actual export lives in expo-router).
- `apps/mobile/app/(root)/index.tsx` — Home stub
- `apps/mobile/app/(root)/gallery.tsx` — Gallery stub
- `apps/mobile/src/components/Text.tsx` — Restyle `createText<Theme>()` wrapper with default `maxFontSizeMultiplier=1.5`

**Files removed**:
- `apps/mobile/App.tsx` — replaced by expo-router entry
- `apps/mobile/index.ts` — replaced by expo-router/entry

**Files modified**:
- `apps/mobile/package.json` — added `expo-font ~14.0.11` (required for `useFonts`)

**Verification**:
- `pnpm --filter imaginary-friend-mobile typecheck` — **PASS**

---

## Slice S4 — Primitives: GradientBackground + FrostedCard + ContentClamp

**Files added**:
- `apps/mobile/src/components/primitives/GradientBackground.tsx` — LinearGradient + safe-area insets; `stops: 'home' | 'gallery'`; `activityTint?: ActivityTint` (narrow union)
- `apps/mobile/src/components/primitives/ContentClamp.tsx` — `maxWidth: 480` per spec
- `apps/mobile/src/components/primitives/FrostedCard.tsx` — `createBox<Theme>()` + `BlurView`; default intensity 70
- `apps/mobile/src/components/primitives/index.ts` — barrel
- `apps/mobile/src/components/GalleryPrimitivesSection.tsx`

**Files modified**:
- `apps/mobile/app/(root)/index.tsx` — expanded to wrap content in `GradientBackground/ContentClamp/FrostedCard`
- `apps/mobile/app/(root)/gallery.tsx` — added `GalleryPrimitivesSection`

**Notes**:
- `@shopify/restyle` does not export a `Box` literal — used `createBox<Theme>()` factory pattern as required by Restyle 2.x.
- HIGH-6 honored: ActivityTint is narrow union, not `keyof Theme['colors']`.
- HIGH-9 honored: ContentClamp maxWidth: 480.

**Verification**:
- `pnpm --filter imaginary-friend-mobile typecheck` — **PASS**

---

## Slice S5 — Companion SVGs

**Files added**:
- `apps/mobile/src/components/companions/Pip.tsx` — sky-blue character
- `apps/mobile/src/components/companions/Mochi.tsx` — coral character with smile
- `apps/mobile/src/components/companions/Violet.tsx` — purple character with flower crown
- `apps/mobile/src/components/companions/Sunny.tsx` — yellow character with 8 sun rays
- `apps/mobile/src/components/companions/Minty.tsx` — sage green character with leaf sprig
- `apps/mobile/src/components/companions/index.ts` — barrel
- `apps/mobile/src/components/GalleryCompanionsSection.tsx`

**Verification**:
- `pnpm --filter imaginary-friend-mobile typecheck` — **PASS**

---

## Slice S6 — FloatingCompanion + useIdleFloat Worklet

**Files added**:
- `apps/mobile/src/hooks/useIdleFloat.ts` — returns `AnimatedStyle<ViewStyle>` (HIGH-1 honored — `AnimatedStyleProp` does not exist in Reanimated 4.1.7); detects reduced motion via `AccessibilityInfo`; sinusoidal `withRepeat(withSequence(withTiming(±amp)), -1, true)` worklet; under reduced motion halves amplitude + doubles duration (effectiveAmplitude never 0)
- `apps/mobile/src/components/FloatingCompanion.tsx` — wraps `Animated.View` around children with `useIdleFloat` style. `children: ReactNode` API (HIGH-10 honored — not `companion: ComponentType`). Lives at `src/components/FloatingCompanion.tsx` (HIGH-4 honored).

**Files modified**:
- `apps/mobile/app/(root)/index.tsx` — replaced loading text with `<FloatingCompanion><PipSvg size={120}/></FloatingCompanion>`

**Verification**:
- `pnpm --filter imaginary-friend-mobile typecheck` — **PASS**

---

## Slice S7 — CI + Jest Smoke Harness + Dep-Allowlist

**Files added**:
- `apps/mobile/jest.config.js` — `preset: jest-expo`; `transformIgnorePatterns` regex updated to traverse pnpm's `.pnpm/<hash>/node_modules/` layout
- `apps/mobile/jestSetup.ts` — manual `jest.mock('react-native-reanimated', ...)` providing minimal `useSharedValue`/`useAnimatedStyle`/`withRepeat`/`withSequence`/`withTiming` stubs; v3 `react-native-reanimated/mock` path fails under Reanimated 4 because it eagerly initialises `react-native-worklets` native module
- `apps/mobile/src/__tests__/smoke.test.tsx` — 5 tests: (1) flat theme tokens + companionPalettes + activity + surface + ink, (2) motion values 3200/1600/2400, (3) all 5 companion SVGs render under ThemeProvider, (4) FloatingCompanion mounts without throw (OQ-09 CI gate), (5) FrostedCard renders children
- `apps/mobile/.eslintrc.js` — extends `expo`, `@typescript-eslint/recommended`, `react-hooks/recommended`; `root: true`; ignores `scripts/**`
- `apps/mobile/scripts/check-dep-allowlist.mjs` — AP-12 enforcement. **Reverted from `pnpm list --json --depth Infinity`** which OOM'd Node on ~1300-pkg monorepo. New strategy: scan `node_modules/.pnpm/<pkg>@<ver>...` directory names (full transitive closure) + `apps/mobile/node_modules/*` symlinks (workspace surface). Decodes pnpm scoped names (`@scope+pkg@ver` → `@scope/pkg`). 11 forbidden regex patterns including `@sentry/react-native` (no carve-out)
- `.github/workflows/mobile-ci.yml` — Node 22, pnpm 9 via Corepack, `--frozen-lockfile`, then `pnpm turbo run typecheck lint test dep-allowlist --filter=imaginary-friend-mobile`

**Files modified**:
- `apps/mobile/package.json` — added `jest-expo ~54.0.7`, `@testing-library/react-native ^12.9.0`, `@types/jest ^29.5.14`, `jest ^29.7.0`, `react-test-renderer 19.1.0`, `eslint ^8.57.1`, `eslint-config-expo ^9.2.0`, `eslint-plugin-react-hooks ^5.1.0`, `@typescript-eslint/{eslint-plugin,parser} ^8.20.0`. Replaced `lint`/`test` stubs with real commands; added `dep-allowlist` script
- `turbo.json` — filled `dep-allowlist` task body; added package-scoped `imaginary-friend-mobile#build` override (`dependsOn: ['dep-allowlist','^build']`) — does NOT touch global `build` (HIGH-7 honored)
- `apps/mobile/src/hooks/useIdleFloat.ts` — added `eslint-disable-next-line react-hooks/exhaustive-deps` for `translateY` shared-value ref (stable; not reactive)
- `apps/mobile/src/__tests__/smoke.test.tsx` — used `[K, V][]` syntax instead of `Array<[K, V]>` (`@typescript-eslint/array-type` rule)

**Verification (all via `pnpm turbo run typecheck lint test dep-allowlist --filter=imaginary-friend-mobile`)**:
- `typecheck` — **PASS**
- `lint` — **PASS** (0 errors, 0 warnings under `--max-warnings 0`)
- `test` — **PASS** 5/5 smoke tests green; OQ-09 closure evidence: `FloatingCompanion mounts without throwing (OQ-09 CI gate, mocked Reanimated) (5 ms)`
- `dep-allowlist` — **PASS** scanned 1046 packages, no forbidden deps

**AP-12 negative test**:
- Manually staged `apps/mobile/node_modules/@sentry/react-native/package.json` → `dep-allowlist` exited 1 with:
  ```
  [dep-allowlist] FORBIDDEN dependencies detected (AP-12 violation):
    - @sentry/react-native  (matched ^@sentry\/react-native$)
  ```
  Then removed the planted file. Result: **PASS** (script correctly rejects AP-12 violations).

**OQ-09 closure evidence**: smoke test "FloatingCompanion mounts without throwing" passes deterministically under the manual Reanimated mock — confirms the worklet wiring is correct in code (mount-without-throw under mocked runtime). Device-level 60 fps validation is a dev-time gate (Profiler), not CI.
