# Intent: 002 Mobile Foundation & Design System

**Feature ID:** 002-mobile-foundation-and-design-system
**Project:** 003-imaginary-friend
**Phase:** 4 — Feature implementation
**Agent:** crispy-intent (autopilot)
**Date:** 2026-05-10
**Status:** Draft — ready for Structure

---

## Direction

Feature 002 wires the locked architecture stack (Expo SDK 54 / Reanimated 4 / `@shopify/restyle` / Nunito / `expo-blur` / `react-native-svg` / `expo-router` / `expo-linear-gradient` — all inherited from [architecture §3 {#tech-stack}](../../architecture.md#tech-stack)) into a coherent walking-skeleton client. The architectural shape is a single root `ThemeProvider` (Restyle) mounted inside `app/_layout.tsx`, which is the expo-router entry slot for the entire navigation tree. Every screen below that slot consumes typed design tokens from the theme without prop-drilling. Three shared surface primitives (`GradientBackground`, `FrostedCard`, `MotionFloat` / `FloatingCompanion`) and five companion SVG components (Pip, Mochi, Violet, Sunny, Minty) compose from the theme. A `useIdleFloat` hook drives the idle-float animation via a Reanimated 4 worklet running purely on the UI thread, closing architecture [OQ-09](../../architecture.md#10-open-architectural-questions). A `dep-allowlist` Turborepo task blocks EAS Build unless the resolved dependency tree is clean of the analytics SDKs named in [AP-12](../../architecture.md#9-anti-patterns-to-avoid), enforced in CI via `.github/workflows/mobile-ci.yml`. The result is a green pipeline every subsequent feature merges into.

---

## Module Layout for `apps/mobile`

```
apps/mobile/
├── app/                            # expo-router file-based route tree (SDK 54 / expo-router 6)
│   ├── _layout.tsx                 # Root layout: ThemeProvider + font-load gate + SafeAreaProvider + GestureHandlerRootView
│   └── (root)/
│       ├── index.tsx               # Home screen: GradientBackground + FrostedCard + FloatingCompanion(PipSvg) smoke test
│       └── gallery.tsx             # Design-system gallery: all companions, all token swatches, all Nunito variants, FrostedCard
├── src/
│   ├── theme/
│   │   ├── theme.ts                # createTheme — token definitions (see Theme Architecture below)
│   │   ├── palettes.ts             # Companion hex palettes + activity hex values (source of truth for token init)
│   │   └── index.ts                # Re-exports Theme, theme, darkTheme
│   ├── components/
│   │   ├── companions/
│   │   │   ├── Pip.tsx             # PipSvg — react-native-svg inline JSX, size + theme palette
│   │   │   ├── Mochi.tsx           # MochiSvg
│   │   │   ├── Violet.tsx          # VioletSvg
│   │   │   ├── Sunny.tsx           # SunnySvg
│   │   │   ├── Minty.tsx           # MintySvg
│   │   │   └── index.ts            # Barrel re-export for all five
│   │   ├── primitives/
│   │   │   ├── FrostedCard.tsx     # expo-blur BlurView + Restyle Box, intensity prop, caller-driven size
│   │   │   ├── GradientBackground.tsx  # expo-linear-gradient multi-stop + optional activityTint prop
│   │   │   └── MotionFloat.tsx     # Wrapper applying useIdleFloat worklet to any child (FloatingCompanion)
│   │   └── Text.tsx                # Restyle Text with variant → Nunito weight/size mapping
│   └── hooks/
│       └── useIdleFloat.ts         # Reanimated 4 idle-float worklet hook (OQ-09 validation)
├── scripts/
│   └── check-dep-allowlist.mjs    # Node ESM script: pnpm list --json → assert AP-12 forbidden packages absent
├── __tests__/
│   └── smoke.test.tsx              # Jest smoke test suite (CT-3: theme tokens, motion tokens, companion renders, worklet mount, FrostedCard)
├── app.json                        # Adds: scheme, userInterfaceStyle: "automatic" (dark-mode-aware)
├── babel.config.js                 # Expo preset; Reanimated v4 + New Arch — no babel plugin needed (worklets via metro)
├── metro.config.js                 # Extends expo/metro-config; watchFolders for workspace root to resolve shared-types
├── jest.config.js                  # jest-expo preset
├── .eslintrc.js                    # expo + @typescript-eslint/recommended + react-hooks/recommended; --max-warnings 0
└── package.json                    # Adds: lint, test scripts; dep: imaginary-friend-shared-types workspace:*
```

> **Touch zone:** `apps/mobile/**` exclusively, plus the repo-root tooling files listed in [Affected Repos](#affected-repos). No changes to `apps/gateway`, `packages/shared-types`, or any other workspace package.

---

## Theme Architecture

Inherits from [architecture §3 {#tech-stack}](../../architecture.md#tech-stack) — Mobile theming row: `@shopify/restyle ^2.4` with typed design tokens.

### `createTheme` Shape

```typescript
// src/theme/theme.ts (structural summary — not the implementation)
const theme = createTheme({
  colors: {
    // Companion palettes (five companions × three tints each)
    companionPip:    { primary, soft, glow },
    companionMochi:  { primary, soft, glow },
    companionViolet: { primary, soft, glow },
    companionSunny:  { primary, soft, glow },
    companionMinty:  { primary, soft, glow },

    // Activity tints
    activityStory:   string,
    activityMath:    string,
    activityArt:     string,
    activityExplore: string,
    activitySleep:   string,

    // Surface tokens
    surfaceBase:   string,   // background behind gradient
    surfaceCard:   string,   // frosted-glass fill at ~18% opacity
    surfaceStrong: string,   // contrast-critical overlays

    // Text tokens
    ink:       string,   // primary text
    inkSubtle: string,   // secondary text
  },
  spacing: {
    xs, sm, md, lg, xl, xxl,  // named steps mapped to design-system pt values
  },
  typography: {
    // Nunito variants — weight → useFonts key mapping
    heading1: { fontFamily: 'Nunito_900Black',     fontSize: 32 },
    heading2: { fontFamily: 'Nunito_800ExtraBold', fontSize: 24 },
    heading3: { fontFamily: 'Nunito_700Bold',      fontSize: 20 },
    body:     { fontFamily: 'Nunito_400Regular',   fontSize: 16 },
    bodyBold: { fontFamily: 'Nunito_600SemiBold',  fontSize: 16 },
    caption:  { fontFamily: 'Nunito_400Regular',   fontSize: 12 },
  },
  borderRadii: {
    pill:      number,  // rounded pill button
    card:      number,  // frosted-glass card corner
    companion: number,  // avatar crop radius
  },
  // Motion timing constants — plain numeric exports, co-located in theme.ts for discoverability.
  // These are NOT Restyle variant keys; they are exported alongside the theme object.
  // floatDuration is wired in this feature; rippleDuration and pulseDuration are reserved for feature 009.
});

export const motion = {
  floatDuration:  3200,  // ms — idle-float period (feature 002 F-7, OQ-09 validation)
  rippleDuration: 1600,  // ms — reserved for feature 009 (ripple animation cue)
  pulseDuration:  2400,  // ms — reserved for feature 009 (pulse animation cue)
} as const;
```

**Companion palette hex values** are defined in `src/theme/palettes.ts` and imported into `theme.ts`. Each `*Palette` constant (e.g., `PipPalette`) is also re-exported from the companion's module file, satisfying spec F-5's named-export requirement.

**WCAG 2.2 AA verification** (spec NF-1): contrast ratios for `ink` on `surfaceCard`, `ink` on each companion `primary` tint, and `ink` on each activity tint MUST be verified by the implementer and documented as inline comments on the relevant token definitions. Minimum 4.5:1 for body text, 3:1 for large text.

---

## Navigation Architecture

Inherits from [architecture §3 {#tech-stack}](../../architecture.md#tech-stack) — Mobile framework row: `expo-router ~6` (SDK 54-aligned).

### Entry Point Migration

The scaffold's `index.ts` calls `registerRootComponent(App)` (research gap 1 — confirmed absent `app/` directory). This feature replaces that pattern:

1. **`package.json` `main`** → change from `"index.ts"` to `"expo-router/entry"`. This is the expo-router 6 bootstrap contract; without it, the file-based router never activates.
2. **`app.json`** → add `"scheme": "imaginaryfriend"` (required by expo-router 6 for deep-link and universal-link support; absence causes runtime warnings per research gap 3). Also add `"userInterfaceStyle": "automatic"` to enable system dark-mode signalling.
3. **`app/_layout.tsx`** → root slot that wraps the entire navigation tree:

```
_layout.tsx responsibilities (in order of mount):
  1. SplashScreen.preventAutoHideAsync() — must call before useFonts
  2. useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black })
  3. Font-load guard: return null until fontsLoaded === true, then SplashScreen.hideAsync()
  4. GestureHandlerRootView (required by react-native-gesture-handler ~2.28)
  5. SafeAreaProvider (react-native-safe-area-context)
  6. ThemeProvider theme={theme} (Restyle — must wrap all screens consuming theme tokens)
  7. <Stack /> — expo-router navigation stack
```

### Route Structure

| File | Route | Purpose |
|------|-------|---------|
| `app/(root)/index.tsx` | `/` | Home: `GradientBackground` + centred `FrostedCard` + `<FloatingCompanion><PipSvg /></FloatingCompanion>` smoke test |
| `app/(root)/gallery.tsx` | `/gallery` | Design-system gallery: all five companions, all token swatches, all Nunito variants, `FrostedCard`, activity pill badges |

**Tablet posture** (spec NF-5, OQR-1): phone layout scaled up; `maxWidth: 480` content-width clamp on the root scroll container, horizontally centred. `SafeAreaView` handles all insets. No two-pane layout in this feature.

---

## Reanimated v4 Wiring

Inherits from [architecture §3 {#tech-stack}](../../architecture.md#tech-stack) — Mobile theming row: `react-native-reanimated ~4.1`. This feature closes architecture **OQ-09** by exercising the v4 worklet API in a CI smoke test.

### Babel / Metro Configuration

- **`babel.config.js`** (new file — research confirmed absent): uses `babel-preset-expo`. In Reanimated 4 with New Architecture (`"newArchEnabled": true` already set in `app.json`), the `react-native-worklets/plugin` babel transform is consumed automatically via the Metro transformer supplied by the `react-native-worklets` peer (resolved as `0.8.3` per research). **No explicit `react-native-reanimated/plugin` entry is needed** (this was the v3 pattern). The `babel.config.js` is created to provide a configuration surface for any future transforms.
- **`metro.config.js`** (new file — research confirmed absent): extends `expo/metro-config`. Must add `watchFolders: [path.resolve(__dirname, '../..')]` (or equivalent monorepo-root path) so Metro can resolve `imaginary-friend-shared-types` from the pnpm workspace hoisted location without a symlink traversal failure (research gap on shared-types wiring).

### `useIdleFloat` Hook Contract

```typescript
// src/hooks/useIdleFloat.ts
// Runs entirely on the UI thread — no JS-thread fallback.
export function useIdleFloat(duration: number): {
  animatedStyle: ReturnType<typeof useAnimatedStyle>;
} {
  const translateY = useSharedValue(0);

  // Reduced-motion detection: query once on mount via AccessibilityInfo.isReduceMotionEnabled()
  // When true: amplitude halved (≈ 4 pt), period doubled (duration * 2).
  // When false: amplitude ≈ 8 pt, period = duration (3200 ms default).
  // The companion is NEVER fully stopped (architecture §7 explicit design intent).

  useEffect(() => {
    // animate with withRepeat(withSequence(withTiming(-amplitude, ...), withTiming(amplitude, ...)), -1, true)
    // The worklet closure captures amplitude and effectiveDuration computed from the reduced-motion flag.
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  return { animatedStyle };
}
```

**API used:** `useSharedValue`, `useAnimatedStyle`, `withRepeat`, `withTiming` (Reanimated 4 stable API). Explicitly avoids the Reanimated 3 `cancelAnimation` / `useAnimatedReaction` patterns that changed in v4 (spec F-7).

**Reduced-motion fallback** (architecture §7, spec NF-2): `AccessibilityInfo.isReduceMotionEnabled()` is awaited in a `useEffect`; the resulting flag drives the amplitude/period computation before the animation starts. The companion retains visible motion at all times.

**Dynamic Type mitigation** (architecture §7, spec NF-3): the `Text` component sets `maxFontSizeMultiplier={1.5}` on its inner `RNText`. The 900-weight Nunito at large headings is the primary risk of clipping at maximum scale; the 1.5× cap prevents layout overflow while respecting the OS font-scale preference. `allowFontScaling` is NOT set to `false`.

---

## SVG Companion Architecture

Inherits from [architecture §3 {#tech-stack}](../../architecture.md#tech-stack) — Mobile theming row: `react-native-svg ~15.13` for companion SVGs.

### Implementation Strategy

Each companion component (`Pip.tsx`, `Mochi.tsx`, `Violet.tsx`, `Sunny.tsx`, `Minty.tsx`) is a pure React component returning an inline `react-native-svg` `<Svg>` tree. **No external `.svg` files** are used in v1. The research gap (gap 8 in research.md) confirms `metro.config.js` is absent; using `react-native-svg-transformer` to import `.svg` files as React components would require a metro config change and an additional transformer dependency. Inline JSX avoids that complexity while keeping the SVG shapes fully accessible to the TypeScript compiler and Restyle theme.

### Component Contract

```typescript
interface CompanionSvgProps {
  size?: number;          // defaults to 120
  style?: StyleProp<ViewStyle>;
}

// Palette consumed from Restyle theme via useTheme():
//   colors.companionPip.primary / .soft / .glow   (for PipSvg)
//   (equivalent for each companion)
//
// Named export from each file:
export const PipPalette = { primary: '#...', soft: '#...', glow: '#...' } as const;
//
// Default export:
export default function PipSvg({ size = 120, style }: CompanionSvgProps): JSX.Element
```

The barrel at `src/components/companions/index.ts` re-exports all five default components and all five named `*Palette` constants.

---

## CI Architecture

### `.github/workflows/mobile-ci.yml`

A new GitHub Actions workflow (the project currently has no `.github/` directory — research confirmed). Single job:

```yaml
steps:
  - uses: actions/checkout@v4
  - uses: pnpm/action-setup@v4
    with: { version: 9 }
  - uses: actions/setup-node@v4
    with: { node-version: 22, cache: pnpm }
  - run: pnpm install --frozen-lockfile
  - run: pnpm turbo run typecheck lint test dep-allowlist --filter=imaginary-friend-mobile...
```

The `--filter=imaginary-friend-mobile...` flag uses Turborepo's affected-graph to include `apps/mobile` and all its upstream workspace dependencies (i.e., `packages/shared-types`).

### AP-12 Enforcement — `dep-allowlist` Turborepo Task

**Architecture anchor:** [AP-12](../../architecture.md#9-anti-patterns-to-avoid) — "zero third-party analytics SDKs in the dependency graph (CI dep-allowlist enforces)."

**Mechanism:**

1. A new task `dep-allowlist` is added to `turbo.json` `pipeline`:
   ```json
   "dep-allowlist": {
     "dependsOn": [],
     "cache": false,
     "inputs": ["package.json", "pnpm-lock.yaml"]
   }
   ```
2. `apps/mobile/package.json` adds a `dep-allowlist` script:
   ```json
   "dep-allowlist": "node scripts/check-dep-allowlist.mjs"
   ```
3. `scripts/check-dep-allowlist.mjs` (Node ESM):
   - Runs `pnpm list --json --depth Infinity --filter imaginary-friend-mobile` via `child_process.execSync`.
   - Flattens the resolved tree and asserts none of the AP-12 forbidden package names appear as runtime (non-dev) dependencies: `mixpanel-react-native`, `@amplitude/analytics-react-native`, `@amplitude/react-native`, `firebase` (when it resolves `@firebase/analytics`), `@segment/analytics-react-native`, `posthog-react-native`, `@heap/react-native-heap`, and `@sentry/react-native` in analytics-capture mode.
   - Exits with code 1 and a human-readable report listing offending packages if found; exits 0 if clean.
4. The mobile `build` task in `turbo.json` lists `dep-allowlist` as a `dependsOn` prerequisite so a dirty allowlist fails before EAS is invoked.

The research audit confirmed 0 forbidden packages currently in the resolved tree (research §Dependency Graph Audit). The guard prevents future drift.

---

## Affected Repos

| Repo | Touch Zone |
|------|-----------|
| `D:\Repos\imaginary-friend` | `apps/mobile/**` — all new source files, config files, tests, scripts |
| `D:\Repos\imaginary-friend` | `turbo.json` — add `dep-allowlist` task; add `dep-allowlist` as `dependsOn` on mobile `build` |
| `D:\Repos\imaginary-friend` | `package.json` (root) — no script changes expected; verify turbo delegates correctly |
| `D:\Repos\imaginary-friend` | `.github/workflows/mobile-ci.yml` — new file (directory does not exist yet) |
| `D:\Repos\imaginary-friend` | `apps/mobile/babel.config.js` — new file (absent per research) |
| `D:\Repos\imaginary-friend` | `apps/mobile/metro.config.js` — new file (absent per research); required for monorepo workspace resolution |

**Zero changes** to `apps/gateway`, `packages/shared-types`, or any other workspace package.

---

## Risks and Mitigations

| Risk | Likelihood | Mitigation |
|------|-----------|-----------|
| **Reanimated v4 worklet API drift** — breaking changes from v3 worklet patterns surface at runtime | Low (already on 4.1.7; API is stable) | `FloatingCompanion` smoke test in Jest (`__tests__/smoke.test.tsx`) fails CI if `useAnimatedStyle` + `withRepeat` + `withTiming` throw at mount time. This is the OQ-09 validation contract. |
| **pnpm + Expo Metro resolution of `imaginary-friend-shared-types`** — `apps/mobile` currently does not list the package as a dependency (research gap 10); imports will fail at typecheck and runtime | Certain without the fix | Add `"imaginary-friend-shared-types": "workspace:*"` to `apps/mobile/package.json` dependencies. Add `watchFolders` in `metro.config.js` pointing at the repo root so Metro traverses the pnpm hoisted store. If hoisting still fails, add `nodeModulesPaths` or an explicit `resolver.extraNodeModules` alias. |
| **Dynamic Type at 900-weight Nunito** — `Nunito_900Black` at heading sizes may clip or overflow at maximum OS font scale | Medium (larger font scale = layout breakage on narrow screens) | `Text` component sets `maxFontSizeMultiplier={1.5}` on all inner `RNText` instances. `allowFontScaling` is never `false`. |
| **Missing `scheme` in `app.json` breaking expo-router 6** — research gap 3 confirms absence | Certain without the fix | Add `"scheme": "imaginaryfriend"` to `app.json` as part of this feature's first file edit. |
| **Font flash (FOUT) before Nunito loads** — no splash-hold logic in current scaffold (research gap 4, 5) | Certain without the fix | `_layout.tsx` calls `SplashScreen.preventAutoHideAsync()` before `useFonts`, and `SplashScreen.hideAsync()` only after `fontsLoaded === true`. |
| **TypeScript version mismatch** — `apps/mobile` pins `typescript ~5.9.2` while `packages/shared-types` uses `5.6` (research risk 10) | Low for this feature (shared-types not deeply consumed in feature 002) | Accepted for feature 002. Tracked as a project-level debt item. Mitigation is a future root-level `typescript` override in `pnpm.overrides`. |
| **No build script on `apps/mobile`** — Turbo `build` silently skips mobile (research gap 9) | Low impact for feature 002 (no bundling needed for a design-system feature) | Feature 002 adds `dep-allowlist` as the concrete mobile build task. A full EAS `build` script is deferred to the CI feature / feature 008 as noted in spec Out of Scope. |

---

## Cross-References

| Reference | Relationship |
|-----------|-------------|
| [architecture §3 {#tech-stack}](../../architecture.md#tech-stack) — Mobile framework row | Inherits: Expo SDK 54 / expo-router ~6 / React 19.1 / RN 0.81 |
| [architecture §3 {#tech-stack}](../../architecture.md#tech-stack) — Mobile theming row | Inherits: `@shopify/restyle ^2.4`, `expo-linear-gradient ~15`, `expo-blur ~15`, `react-native-svg ~15.13`, `react-native-reanimated ~4.1`, `react-native-gesture-handler ~2.28`, `@expo-google-fonts/nunito ~0.4` |
| [architecture §3 {#tech-stack}](../../architecture.md#tech-stack) — Build / package row | Inherits: `pnpm ^9`, `turbo ^2` monorepo pipeline |
| [architecture §7 Accessibility](../../architecture.md) — Dynamic Type + reduced-motion | Enforced in `Text` component (`maxFontSizeMultiplier={1.5}`) and `useIdleFloat` (amplitude halved, period doubled, never frozen) |
| **architecture OQ-09** — Re-validate Reanimated 4 worklet API | **CLOSED by this feature** via `FloatingCompanion` idle-float worklet + Jest smoke test in CI |
| **architecture AP-12** — Zero third-party analytics SDKs | **ENFORCED by this feature** via `dep-allowlist` Turborepo task + `check-dep-allowlist.mjs` script in CI |
| [vision.md TH-01](../../vision.md) — Companion identity & persistence | Supported: five companion SVG components (Pip, Mochi, Violet, Sunny, Minty) with distinct palettes establish the visual identity layer that feature 006 (companion picker) builds on |
| [vision.md TH-08](../../vision.md) — Cross-platform mobile shell & design system | Directly implemented: Nunito typography, multi-stop gradient background, frosted-glass cards, the five companion SVGs, activity colour palette, expo-router navigation skeleton |
| [scaffold-report.md F-1](../../scaffold-report.md) — Expo SDK drift (SDK 54 / Reanimated 4) | **CLOSED by this feature**: intentionally targets SDK 54 / Reanimated 4.1.7 and validates the v4 worklet API as the closure act |

---

## Reviewer Findings

<!-- Populated by orchestrator from spec-review + code-review at the intent gate. -->

## Reviewer Findings

_Appended by orchestrator after Intent review gate (spec-review + code-review). All findings are medium/low — gate passed under autopilot. Implementer should address these in the first slice or earliest applicable slice._

### From spec-review

- **[medium] Component naming/path inconsistency** — Spec F-7 / CT-3 prescribes `src/components/FloatingCompanion.tsx`. Intent placed it at `src/components/primitives/MotionFloat.tsx`. **Action:** Use spec path `src/components/FloatingCompanion.tsx`. Rename in Plan.
- **[medium] AP-12 Sentry carve-out unimplementable via dep-tree alone** — Dep-tree cannot reveal Sentry analytics-mode integrations. **Action:** At PoC scope, prohibit `@sentry/react-native` entirely in the allowlist script (simplest; no Sentry dep exists today). Revisit if/when error monitoring is intentionally added.
- **[low] Smoke-test path** — Spec CT-3 says `src/__tests__/smoke.test.tsx`; intent placed at `__tests__/smoke.test.tsx`. **Action:** Use spec path.
- **[low] NF-4 (60 fps) gate not surfaced in intent** — **Action:** Implementer must run Profiler/Flipper verification before PR-ready.
- **[low] `useIdleFloat` reduced-motion async race** — `AccessibilityInfo.isReduceMotionEnabled()` is async; use two-effect pattern or `isReduceMotionEnabledSync()` fallback. **Action:** Document in hook contract during Plan.

### From code-review

- **[medium] Turbo `dep-allowlist` wiring must be package-scoped** — Use `"imaginary-friend-mobile#build": { "dependsOn": ["dep-allowlist", "^build"] }`. Do NOT touch the global `build` task (would break `apps/gateway` and `packages/shared-types`). **Action:** Honour in Plan.
- **[medium] Jest test setup missing devDeps + Reanimated mock** — Add `jest-expo`, `@testing-library/react-native`, `@types/jest` to `apps/mobile` devDependencies; create `jest.config.js` with `setupFiles: ['<rootDir>/jestSetup.ts']`; jestSetup imports `react-native-reanimated/mock`. Scope the OQ-09 claim: CI smoke test validates "mounts without throw under mocked Reanimated"; device-level v4 worklet validation is a dev-time check via Profiler. **Action:** Honour in Plan.
- **[medium] SplashScreen import path under Expo SDK 54** — Import `SplashScreen` from `'expo'`, not `'expo-splash-screen'`. `expo-router/entry` already calls `preventAutoHideAsync()` — `_layout.tsx` only needs `hideAsync()` after fonts load. **Action:** Honour in Plan.
- **[low] CI `--filter` direction documented incorrectly** — `pkg...` selects dependents (none exist for mobile); `...pkg` selects dependencies. Functionally harmless because `dependsOn: ["^build"]` handles the upstream build order regardless. **Action:** Cosmetic — fix the comment in the workflow file or accept as-is.

### Gate result

`gates.intent: passed` — recorded in `review-gates.yaml`.
