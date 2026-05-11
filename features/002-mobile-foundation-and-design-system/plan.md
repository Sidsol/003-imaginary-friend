# Plan: 002 Mobile Foundation & Design System

**Feature ID:** 002-mobile-foundation-and-design-system
**Project:** 003-imaginary-friend
**Phase:** 4 — Feature implementation
**Agent:** crispy-plan (autopilot)
**Date:** 2026-05-10
**Status:** Ready for Implementation

---

## Goal Recap

Feature 002 delivers the complete walking-skeleton client for Imaginary Friend: the `@shopify/restyle` design-token vocabulary, five Nunito font weights, a multi-stop gradient background, a frosted-glass card primitive, five companion SVG components (Pip, Mochi, Violet, Sunny, Minty), an `expo-router` two-screen skeleton, and a Reanimated 4 idle-float worklet on one companion that closes architecture OQ-09. It also wires the Turborepo CI harness — `typecheck`, `lint`, `test`, and a dep-allowlist guard enforcing AP-12 — so every subsequent feature merges into a green pipeline. All work is confined to `apps/mobile/**` plus the repo-root files `turbo.json` and `.github/workflows/mobile-ci.yml`.

---

## Files to Create

### S1 — Monorepo Wiring

#### `apps/mobile/metro.config.js` — Metro monorepo resolver
**Purpose:** Extends `expo/metro-config`; adds `watchFolders` pointing at the repo root so Metro can traverse the pnpm-hoisted `node_modules` tree and resolve `imaginary-friend-shared-types` without symlink failures.  
**Key exports:** none (CJS config object via `module.exports`).  
**Line budget:** ~18 lines.

```js
// sketch
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');
const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, '../..')];
module.exports = config;
```

#### `apps/mobile/babel.config.js` — Babel config surface
**Purpose:** Applies `babel-preset-expo`. Reanimated 4 + New Arch does **not** require the `react-native-reanimated/plugin` Babel entry (that was the v3 pattern); worklets are transformed by the Metro transformer supplied by `react-native-worklets`.  
**Key exports:** none (CJS function via `module.exports`).  
**Line budget:** ~8 lines.

```js
module.exports = function (api) {
  api.cache(true);
  return { presets: ['babel-preset-expo'] };
};
```

---

### S2 — Restyle Theme + Tokens

#### `apps/mobile/src/theme/palettes.ts` — Companion hex palettes + activity/surface tokens
**Purpose:** Single source of truth for all design-token hex values. Companion palettes live here as a standalone `companionPalettes` constant (NOT inside Restyle `theme.colors`, which must be flat strings). Imported by `theme/index.ts` for the flat companion accent entries and consumed directly by companion SVG components.  
**Key exports:**
- `companionPalettes` — `{ pip, mochi, violet, sunny, minty: { primary: string; soft: string; glow: string } } as const`.
- `CompanionKey` — `keyof typeof companionPalettes` (type alias).
- `PipPalette`, `MochiPalette`, `VioletPalette`, `SunnyPalette`, `MintyPalette` — convenience aliases (`companionPalettes.pip`, etc.) typed as `{ primary: string; soft: string; glow: string }`.
- `activityColors` — `{ story, math, art, explore, sleep: string }`.
- `surfaceColors` — `{ base, card, strong: string }`.
- `textColors` — `{ ink, inkSubtle: string }`.

WCAG 2.2 AA contrast comments inline (≥ 4.5:1 body, ≥ 3:1 large):
- `ink` on `surfaceCard` (frosted fill ~18 % opacity).
- `ink` on each companion `primary` tint.
- `ink` on each activity tint.

**Line budget:** ~90 lines.

#### `apps/mobile/src/theme/theme.ts` — `createTheme` + `motion` constants
**Purpose:** Defines the typed Restyle theme consumed by `ThemeProvider` and all screen/component consumers via `useTheme()`.  
**Key exports:**
- `theme` — the light theme object (type: `Theme`).
- `darkTheme` — dark variant (overrides surface + ink tokens).
- `Theme` — TypeScript type alias (`typeof theme`).
- `motion` — `{ floatDuration: 3200; rippleDuration: 1600; pulseDuration: 2400 } as const`.

`motion` is a plain named export alongside the theme, **not** a `createTheme` variant key.  
**Line budget:** ~110 lines.

#### `apps/mobile/src/theme/index.ts` — Theme barrel
**Purpose:** Single import point for all theme artifacts.  
**Key exports (re-exports):** `Theme`, `theme`, `darkTheme`, `motion`, `companionPalettes`, `CompanionKey`, `PipPalette`, `MochiPalette`, `VioletPalette`, `SunnyPalette`, `MintyPalette`.  
**Line budget:** ~14 lines.

---

### S3 — Fonts, ThemeProvider & expo-router Skeleton

#### `apps/mobile/app/_layout.tsx` — Root layout
**Purpose:** App entry slot for expo-router. Mount order (architecture §3, intent §Navigation Architecture):

1. `SplashScreen.hideAsync()` called after fonts load — imported from **`'expo'`** (not `'expo-splash-screen'`). `preventAutoHideAsync()` is **already** called by `expo-router/entry`; `_layout.tsx` must NOT call it again.
2. `useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black })` from `@expo-google-fonts/nunito`.
3. Font-load guard: `if (!fontsLoaded) return null;` then `SplashScreen.hideAsync()`.
4. `<GestureHandlerRootView style={{ flex: 1 }}>` (react-native-gesture-handler ~2.28).
5. `<SafeAreaProvider>` (react-native-safe-area-context).
6. `<ThemeProvider theme={theme}>` (Restyle).
7. `<Stack />` (expo-router navigation stack).

**Key exports:** default `RootLayout`.  
**Line budget:** ~55 lines.

#### `apps/mobile/src/components/Text.tsx` — Restyle Text component
**Purpose:** Wraps `createText(theme)` from `@shopify/restyle`; enforces `maxFontSizeMultiplier={1.5}` on the inner `RNText` (spec NF-3 Dynamic Type cap). `allowFontScaling` is **never** set to `false`.  
**Key exports:** `Text` (default export), `TextProps`.  
**Line budget:** ~30 lines.

```ts
// variant → weight × size mapping (via theme.typography):
// heading1  → Nunito_900Black   / 32
// heading2  → Nunito_800ExtraBold / 24
// heading3  → Nunito_700Bold    / 20
// body      → Nunito_400Regular / 16
// bodyBold  → Nunito_600SemiBold / 16
// caption   → Nunito_400Regular / 12
```

#### `apps/mobile/app/(root)/index.tsx` — Home screen stub
**Purpose:** Minimal stub (S3); expanded to full layout in S4 (primitives) and S6 (FloatingCompanion).  
**Key exports:** default `HomeScreen`.  
**Line budget:** ~20 lines (stub), ~40 lines (final after S6).

#### `apps/mobile/app/(root)/gallery.tsx` — Design-system gallery
**Purpose:** Stub in S3; expanded in S4 (GalleryPrimitivesSection) and S5 (GalleryCompanionsSection). Final render shows all five companions, surface token swatches, Nunito variant samples, `FrostedCard`, and activity tint pill badges.  
**Key exports:** default `GalleryScreen`.  
**Line budget:** ~30 lines (stub), ~130 lines (final after S5).

---

### S4 — Primitives: GradientBackground + FrostedCard

#### `apps/mobile/src/components/primitives/GradientBackground.tsx`
**Purpose:** Full-bleed multi-stop gradient background that fills safe-area insets and accepts an optional activity tint.  
**Key exports:** `GradientBackground` (default export).  
**Props:**
```ts
// ActivityTint is the narrow union of activity colour keys in the Restyle theme.
type ActivityTint = 'activityStory' | 'activityMath' | 'activityArt' | 'activityExplore' | 'activitySleep';

interface GradientBackgroundProps {
  stops?: 'home' | 'gallery';   // preset stop configuration; defaults to 'home'
  activityTint?: ActivityTint;  // blends activity colour into one gradient stop (spec F-3)
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}
```
Implementation notes:
- Uses `expo-linear-gradient` `<LinearGradient>`.
- Minimum 3 colour stops derived from `theme.colors.surfaceBase` + companion/activity palette.
- Uses `useSafeAreaInsets()` from `react-native-safe-area-context` for edge-to-edge fill with `paddingTop: insets.top` etc.
**Line budget:** ~65 lines.

#### `apps/mobile/src/components/primitives/FrostedCard.tsx`
**Purpose:** Frosted-glass card using `expo-blur` `BlurView` wrapped in a Restyle `Box`.  
**Key exports:** `FrostedCard` (default export).  
**Props:**
```ts
interface FrostedCardProps {
  intensity?: number;                  // defaults to 70; range 60–80 per spec F-4
  tint?: 'light' | 'dark';            // defaults to 'light'
  padding?: keyof Theme['spacing'];    // optional padding token
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}
```
Implementation notes:
- `<BlurView intensity={intensity ?? 70} tint={tint ?? 'light'}>` inside `<Box borderRadius="card" backgroundColor="surfaceCard">`.
- No hardcoded dimensions — caller-driven size.
- Renders on both iOS (native blur) and Android (`expo-blur` software fallback).
**Line budget:** ~45 lines.

#### `apps/mobile/src/components/primitives/ContentClamp.tsx` — Max-width centering primitive
**Purpose:** Addresses NF-5 (max-width 480pt). A zero-configuration wrapper that centres content on wide screens (tablets, landscape phones) at a maximum of 480pt, preventing stretched layouts.  
**Key exports:** `ContentClamp` (default export).  
**Props:**
```ts
interface ContentClampProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}
```
Implementation:
```tsx
<View style={[{ width: '100%', maxWidth: 480, alignSelf: 'center' }, style]}>
  {children}
</View>
```
**Usage:** Wrap home screen content and both gallery sections inside `<ContentClamp>`.  
**Line budget:** ~18 lines.

#### `apps/mobile/src/components/primitives/index.ts` — Primitives barrel
**Key exports (re-exports):** `GradientBackground`, `FrostedCard`, `ContentClamp`.  
**Line budget:** ~6 lines.

---

### S5 — Companion SVGs: Pip, Mochi, Violet, Sunny, Minty

All five share the same contract:

```ts
// Shared interface
interface CompanionSvgProps {
  size?: number;               // defaults to 120
  style?: StyleProp<ViewStyle>;
}
// Each file exports:
export const <Name>Palette: { primary: string; soft: string; glow: string };
export default function <Name>Svg({ size = 120, style }: CompanionSvgProps): JSX.Element;
```

Palette colours are read from `companionPalettes[name]` (the standalone constant from `palettes.ts`, NOT from `useTheme().colors`) so the lookup is type-safe and dark-theme surface tokens remain independent. Companion SVGs may also accept a palette via a `getCompanionPalette(name: CompanionKey)` helper (a simple lookup into `companionPalettes`). Each companion file re-exports its palette slice (`PipPalette = companionPalettes.pip`, etc.) for barrel consumers. Components are pure (no animation, no state).

SVG shapes: inline `react-native-svg` JSX (`Svg`, `Path`, `Circle`, `G`, `Defs`, `LinearGradient` as needed). Shapes are geometrically distinct per companion (e.g., Pip: round face + small pip dot; Mochi: mochi-round blob; Violet: star/flower crown; Sunny: sun rays; Minty: leaf/mint sprig silhouette). Pixel-perfect artwork is a design asset concern deferred to feature 006.

| File | Component | Palette source | Line budget |
|------|-----------|----------------|-------------|
| `src/components/companions/Pip.tsx` | `PipSvg` + `PipPalette` | `companionPalettes.pip` | ~75 |
| `src/components/companions/Mochi.tsx` | `MochiSvg` + `MochiPalette` | `companionPalettes.mochi` | ~75 |
| `src/components/companions/Violet.tsx` | `VioletSvg` + `VioletPalette` | `companionPalettes.violet` | ~75 |
| `src/components/companions/Sunny.tsx` | `SunnySvg` + `SunnyPalette` | `companionPalettes.sunny` | ~75 |
| `src/components/companions/Minty.tsx` | `MintySvg` + `MintyPalette` | `companionPalettes.minty` | ~75 |

#### `apps/mobile/src/components/companions/index.ts` — Companions barrel
**Key exports (re-exports):** `PipSvg`, `MochiSvg`, `VioletSvg`, `SunnySvg`, `MintySvg`, `PipPalette`, `MochiPalette`, `VioletPalette`, `SunnyPalette`, `MintyPalette`.  
**Line budget:** ~15 lines.

---

### S6 — FloatingCompanion + useIdleFloat Worklet

#### `apps/mobile/src/hooks/useIdleFloat.ts`
**Purpose:** Reanimated 4 idle-float worklet hook. Closes architecture OQ-09 by exercising the v4 `useSharedValue` + `useAnimatedStyle` + `withRepeat` + `withTiming` API. Implements the reduced-motion fallback (architecture §7, spec NF-2).  
**Key exports:** `useIdleFloat`.

**Full contract:**
```ts
export function useIdleFloat(opts?: {
  amplitude?: number;  // vertical float amplitude in points; defaults to 8
  durationMs?: number; // period in ms; defaults to motion.floatDuration (3200)
}): AnimatedStyle<ViewStyle>
```

Implementation — two-effect pattern (Reviewer Finding [low] "async race"):
```ts
// Effect 1: reduced-motion detection
//   - AccessibilityInfo.addEventListener('reduceMotionChanged', handler)
//   - AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion)
//   - cleans up listener on unmount

// Effect 2: animation startup (deps: [reduceMotion, amplitude, durationMs])
//   effectiveAmplitude = reduceMotion ? amplitude/2 : amplitude   (never 0)
//   effectiveDuration  = reduceMotion ? durationMs*2 : durationMs
//   translateY.value = withRepeat(
//     withSequence(
//       withTiming(-effectiveAmplitude, { duration: effectiveDuration/2 }),
//       withTiming( effectiveAmplitude, { duration: effectiveDuration/2 }),
//     ),
//     -1,   // infinite
//     true  // reverse (sinusoidal)
//   )
```

APIs used (Reanimated 4 stable only): `useSharedValue`, `useAnimatedStyle`, `withRepeat`, `withTiming`, `withSequence`. **Never** uses v3-only patterns (`cancelAnimation` as teardown, `useAnimatedReaction`, deprecated `runOnJS` for trivial UI work).

NF-4 note: device-level 60 fps validation is a **dev-time gate** (Profiler/Flipper), not a CI gate. CI smoke test validates mount-without-throw under mocked Reanimated.

**Line budget:** ~65 lines.

#### `apps/mobile/src/components/FloatingCompanion.tsx`
**Purpose:** Wraps any companion SVG (passed as JSX children) in a Reanimated `Animated.View` driven by `useIdleFloat`. Path is `src/components/FloatingCompanion.tsx` (spec F-7 path — NOT `primitives/MotionFloat.tsx`; Reviewer Finding [medium]).  
**Key exports:** `FloatingCompanion` (default export).

**Props:**
```ts
interface FloatingCompanionProps {
  children: ReactNode;              // companion SVG element, e.g. <PipSvg size={120} />
  size?: number;                    // convenience forwarded to children if needed; defaults to 120
  style?: StyleProp<ViewStyle>;     // applied to Animated.View wrapper
}
```

Internally calls `useIdleFloat()` (no arguments — hook defaults to `motion.floatDuration` and amplitude 8pt). The call site uses the **object form** `useIdleFloat({ durationMs: motion.floatDuration })` if a different period is needed, but the zero-arg call is the default for `FloatingCompanion`.

Usage: `<FloatingCompanion><PipSvg size={120} /></FloatingCompanion>`  
Internally renders: `<Animated.View style={[animatedStyle, style]}>{children}</Animated.View>`  
**Line budget:** ~30 lines.

---

### S7 — CI, Jest Smoke Harness & Dep-Allowlist

#### `apps/mobile/jest.config.js`
**Purpose:** Jest configuration for the mobile package.  
**Key config:**
```js
module.exports = {
  preset: 'jest-expo',
  setupFiles: ['<rootDir>/jestSetup.ts'],
  transformIgnorePatterns: [
    'node_modules/(?!(jest-)?react-native|@react-native|react-clone-referenced-element' +
    '|@react-native-community|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*' +
    '|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules' +
    '|sentry-expo|native-base|react-native-svg|react-native-reanimated' +
    '|@shopify/restyle)',
  ],
};
```
**Line budget:** ~20 lines.

#### `apps/mobile/jestSetup.ts`
**Purpose:** Global Jest setup — mocks Reanimated so component smoke tests run in the Jest VM.  
**Content:** `import 'react-native-reanimated/mock';`  
**Line budget:** ~5 lines.

#### `apps/mobile/src/__tests__/smoke.test.tsx` — Smoke test suite (CT-3)
**Purpose:** Five tests that form the OQ-09 validation gate and the design-system baseline.  
**Line budget:** ~90 lines.

Test cases:
1. **Theme token completeness** — imports `{ theme, companionPalettes }` from `../../theme`; asserts flat companion accent keys (`theme.colors.companionPipPrimary`, `companionMochiPrimary`, etc. — all 15 companion entries), `companionPalettes.pip.primary/.soft/.glow` (and likewise for all 5 companions), `.activityStory`, `.activityMath`, `.activityArt`, `.activityExplore`, `.activitySleep`, `.surfaceBase`, `.surfaceCard`, `.surfaceStrong`, `.ink` are defined and non-empty strings.
2. **Motion token values** — imports `{ motion }`; asserts `motion.floatDuration === 3200`, `motion.rippleDuration === 1600`, `motion.pulseDuration === 2400`.
3. **Companion SVG renders** — for each of 5 companions, `render(<ThemeProvider theme={theme}><XxxSvg size={120} /></ThemeProvider>)`; asserts result is not null (pure render guard; no SVG internals inspection).
4. **FloatingCompanion worklet smoke test** — `render(<ThemeProvider theme={theme}><FloatingCompanion><PipSvg size={120} /></FloatingCompanion></ThemeProvider>)`; asserts no throw (OQ-09 CI validation under mocked Reanimated).
5. **FrostedCard renders** — `render(<ThemeProvider theme={theme}><FrostedCard><Text variant="body">test</Text></FrostedCard></ThemeProvider>)`; asserts not null.

#### `apps/mobile/.eslintrc.js` — ESLint configuration
**Purpose:** Enforces type safety and React hooks correctness at `--max-warnings 0`.  
**Extends:** `['expo', 'plugin:@typescript-eslint/recommended', 'plugin:react-hooks/recommended']`.  
**Line budget:** ~20 lines.

#### `apps/mobile/scripts/check-dep-allowlist.mjs` — AP-12 enforcement script
**Purpose:** Node ESM script; scans the resolved pnpm dependency tree of `imaginary-friend-mobile` for forbidden analytics packages. Exits 1 with a human-readable offender list if any are found; exits 0 if clean.

**Forbidden package patterns (hard rule AP-12):**
```
mixpanel*
@amplitude/*
amplitude-*
@react-native-firebase/analytics
firebase  (top-level)
@segment/*
posthog-react-native
posthog-*
heap-react-native
@heap/react-native-heap
@sentry/react-native    ← prohibited entirely at PoC scope (Reviewer Finding [medium])
```

**Mechanism:**
```js
import { execSync } from 'child_process';
// pnpm list --json --depth Infinity --filter imaginary-friend-mobile --prod
// flatten all package names from the JSON tree
// match against forbidden patterns (exact names + glob patterns via minimatch or manual prefix checks)
// exit(1) + console.error listing if any match; exit(0) otherwise
```
**Line budget:** ~65 lines.

#### `.github/workflows/mobile-ci.yml` — CI workflow
**Purpose:** Mandatory CI job. Runs on every push and PR. Hard rules: Node 22, pnpm via Corepack, `--frozen-lockfile`.  

```yaml
name: mobile-ci
on: [push, pull_request]
jobs:
  ci:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with: { version: 9 }
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: pnpm }
      - run: pnpm install --frozen-lockfile
      - run: pnpm turbo run typecheck lint test dep-allowlist --filter=imaginary-friend-mobile
        # Note: no trailing '...' — dep-allowlist dependsOn in turbo.json handles upstream build order.
        # Trailing '...' selects dependents (nothing downstream of mobile at PoC scope);
        # the package-scoped dependsOn: ["^build"] pulls shared-types build automatically.
```
**Line budget:** ~28 lines.

---

## Files to Modify

### `apps/mobile/package.json`

**S1 changes:**
```jsonc
// BEFORE:
"main": "index.ts",
"scripts": {
  "start": "expo start",
  "android": "expo start --android",
  "ios": "expo start --ios",
  "web": "expo start --web",
  "typecheck": "tsc --noEmit"
},
"dependencies": { /* existing */ }

// AFTER (S1 additions, stubs):
"main": "expo-router/entry",            // ← changed; activates expo-router file-router
"scripts": {
  "start": "expo start",
  "android": "expo start --android",
  "ios": "expo start --ios",
  "web": "expo start --web",
  "typecheck": "tsc --noEmit",
  "lint": "echo \"no lint yet\"",        // ← stub; replaced in S7
  "test": "echo \"no tests yet\""        // ← stub; replaced in S7
},
"dependencies": {
  /* existing */,
  "imaginary-friend-shared-types": "workspace:*"  // ← added
},
```

**S7 changes:**
```jsonc
"scripts": {
  /* existing */,
  "lint": "eslint . --ext .ts,.tsx --max-warnings 0",  // ← replaces stub
  "test": "jest --passWithNoTests",                      // ← replaces stub
  "dep-allowlist": "node scripts/check-dep-allowlist.mjs" // ← new
},
"devDependencies": {
  "@types/react": "~19.1.0",
  "typescript": "~5.9.2",
  "jest-expo": "*",                        // ← added
  "@testing-library/react-native": "*",    // ← added
  "@types/jest": "*"                       // ← added
},
```

### `apps/mobile/app.json`

**S1 changes:**
```jsonc
// BEFORE:
"userInterfaceStyle": "light"
// (no scheme field)

// AFTER:
"scheme": "imaginaryfriend",        // ← added; required by expo-router 6 for deep-link support
"userInterfaceStyle": "automatic",  // ← changed; enables system dark-mode signalling
```

### `turbo.json` (repo root)

**S1 change:** Add `dep-allowlist` task shell.  
**S7 change:** Fill `dep-allowlist` task body and add package-scoped `imaginary-friend-mobile#build` override.

```jsonc
// BEFORE:
{
  "$schema": "https://turborepo.org/schema.json",
  "pipeline": {
    "build":     { "dependsOn": ["^build"], "outputs": ["dist/**"] },
    "dev":       { "cache": false, "persistent": true },
    "lint":      {},
    "test":      { "dependsOn": ["^build"] },
    "typecheck": { "dependsOn": ["^build"] }
  }
}

// AFTER:
{
  "$schema": "https://turborepo.org/schema.json",
  "pipeline": {
    "build":     { "dependsOn": ["^build"], "outputs": ["dist/**"] },
    "dev":       { "cache": false, "persistent": true },
    "lint":      {},
    "test":      { "dependsOn": ["^build"] },
    "typecheck": { "dependsOn": ["^build"] },
    "dep-allowlist": {                           // ← new task
      "dependsOn": [],
      "cache": false,
      "inputs": ["package.json", "pnpm-lock.yaml"]
    },
    // CRITICAL: package-scoped override — do NOT touch the global "build" task.
    // Touching global build would break apps/gateway and packages/shared-types builds.
    "imaginary-friend-mobile#build": {           // ← new package-scoped override (Reviewer Finding [medium])
      "dependsOn": ["dep-allowlist", "^build"]
    }
  }
}
```

### `apps/mobile/app/(root)/gallery.tsx` (expanded across slices)

- **S3:** minimal stub — `<ScrollView><Text variant="heading2">Gallery</Text></ScrollView>`.
- **S4:** adds `<GalleryPrimitivesSection>` wrapped in `<ContentClamp>` — `GradientBackground`, `FrostedCard`, surface token swatches, Nunito variant samples.
- **S5:** adds `<GalleryCompanionsSection>` wrapped in `<ContentClamp>` — all five companions at `size={120}` and `size={60}`, activity pill badges. The S4 and S5 implementers **must coordinate**: S4 owns the `GalleryPrimitivesSection` component; S5 appends `GalleryCompanionsSection` to avoid the shared-file conflict (fleet mitigation per outline Fleet Eligibility).

### `apps/mobile/app/(root)/index.tsx` (expanded across slices)

- **S3:** stub — `<View><Text variant="heading1">Home</Text></View>`.
- **S4:** expanded — `<GradientBackground>` + centred `<ContentClamp>` + `<FrostedCard>` with placeholder text.
- **S6:** final — `<GradientBackground>` + `<ContentClamp>` + `<FrostedCard>` + `<FloatingCompanion><PipSvg size={120} /></FloatingCompanion>`.

---

## Key Signatures / Contracts

### Theme Shape

```ts
// src/theme/theme.ts
import { createTheme } from '@shopify/restyle';

const theme = createTheme({
  colors: {
    // Companion accents — FLAT strings (Restyle BaseTheme requires {[k: string]: string})
    // Source of truth is companionPalettes in palettes.ts; these entries mirror it at build time.
    companionPipPrimary: string;    companionPipSoft: string;    companionPipGlow: string;
    companionMochiPrimary: string;  companionMochiSoft: string;  companionMochiGlow: string;
    companionVioletPrimary: string; companionVioletSoft: string; companionVioletGlow: string;
    companionSunnyPrimary: string;  companionSunnySoft: string;  companionSunnyGlow: string;
    companionMintyPrimary: string;  companionMintySoft: string;  companionMintyGlow: string;
    // Activity tints (used by GradientBackground.activityTint)
    activityStory:   string;
    activityMath:    string;
    activityArt:     string;
    activityExplore: string;
    activitySleep:   string;
    // Surface tokens
    surfaceBase:   string;  // background behind gradient
    surfaceCard:   string;  // frosted-glass fill ~18% opacity
    surfaceStrong: string;  // contrast-critical overlays
    // Text tokens
    ink:       string;  // primary text
    inkSubtle: string;  // secondary text
  },
  spacing: {
    xs: number;  // ~4
    sm: number;  // ~8
    md: number;  // ~16
    lg: number;  // ~24
    xl: number;  // ~32
    xxl: number; // ~48
  },
  typography: {
    heading1: { fontFamily: 'Nunito_900Black';     fontSize: 32 };
    heading2: { fontFamily: 'Nunito_800ExtraBold'; fontSize: 24 };
    heading3: { fontFamily: 'Nunito_700Bold';      fontSize: 20 };
    body:     { fontFamily: 'Nunito_400Regular';   fontSize: 16 };
    bodyBold: { fontFamily: 'Nunito_600SemiBold';  fontSize: 16 };
    caption:  { fontFamily: 'Nunito_400Regular';   fontSize: 12 };
  },
  borderRadii: {
    pill:      number;  // rounded pill button (e.g., 999)
    card:      number;  // frosted-glass card corner (e.g., 20)
    companion: number;  // avatar crop radius (e.g., 60)
  },
});

export type Theme = typeof theme;
export { theme };
export const darkTheme: Theme = { ...theme, colors: { /* dark overrides */ } };

// Motion timing constants — plain named export, NOT a createTheme variant key.
// floatDuration wired in feature 002; rippleDuration + pulseDuration reserved for feature 009.
export const motion = {
  floatDuration:  3200,  // ms — idle-float period (F-7, OQ-09 validation)
  rippleDuration: 1600,  // ms — reserved for feature 009
  pulseDuration:  2400,  // ms — reserved for feature 009
} as const;
```

### `GradientBackground` Props

```ts
// ActivityTint is a narrow union — only the five activity colour keys in the Restyle theme.
// Using keyof Theme['colors'] would be too broad (includes surface/text/companion keys).
type ActivityTint = 'activityStory' | 'activityMath' | 'activityArt' | 'activityExplore' | 'activitySleep';

interface GradientBackgroundProps {
  stops?: 'home' | 'gallery';   // preset gradient stop configuration; defaults to 'home'
  activityTint?: ActivityTint;  // blends activity colour into one stop (spec F-3)
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}
```

### `FrostedCard` Props

```ts
interface FrostedCardProps {
  intensity?: number;               // BlurView intensity; defaults to 70 (range 60–80)
  tint?: 'light' | 'dark';         // BlurView tint; defaults to 'light'
  padding?: keyof Theme['spacing']; // optional Restyle spacing token for inner padding
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}
```

### Companion SVG Components

```ts
// Shared interface for all five companions
interface CompanionSvgProps {
  size?: number;               // defaults to 120
  style?: StyleProp<ViewStyle>;
}

// Each file (e.g., Pip.tsx) exports:
export const PipPalette: { primary: string; soft: string; glow: string } = companionPalettes.pip;
export default function PipSvg({ size = 120, style }: CompanionSvgProps): JSX.Element;

// Palette read at render time via companionPalettes constant (NOT via useTheme()):
// import { companionPalettes } from '../../theme';
// const { primary, soft, glow } = companionPalettes.pip;
// Alternatively via a helper: getCompanionPalette('pip') → companionPalettes['pip']
```

### `useIdleFloat` Hook

```ts
// src/hooks/useIdleFloat.ts
import type { AnimatedStyle } from 'react-native-reanimated';

export function useIdleFloat(opts?: {
  amplitude?: number;  // vertical float amplitude in points; defaults to 8
  durationMs?: number; // full-cycle period in ms; defaults to motion.floatDuration (3200)
}): AnimatedStyle<ViewStyle>

// Reanimated 4 stable API used: useSharedValue, useAnimatedStyle, withRepeat, withTiming, withSequence
// Two-effect pattern:
//   Effect 1: reduceMotion state ← AccessibilityInfo listener + isReduceMotionEnabled() async query
//   Effect 2: animation ← [reduceMotion, amplitude, durationMs] deps
//     effectiveAmplitude = reduceMotion ? amplitude/2 : amplitude   (NEVER 0 — arch §7)
//     effectiveDuration  = reduceMotion ? durationMs*2 : durationMs
//     translateY.value = withRepeat(withSequence(withTiming(-eff, ...), withTiming(+eff, ...)), -1, true)
```

### `FloatingCompanion` Props

```ts
interface FloatingCompanionProps {
  children: ReactNode;              // companion SVG element, e.g. <PipSvg size={120} />
  size?: number;                    // convenience size hint; defaults to 120
  style?: StyleProp<ViewStyle>;     // applied to Animated.View wrapper
}

// Usage: <FloatingCompanion><PipSvg size={120} /></FloatingCompanion>
// File: apps/mobile/src/components/FloatingCompanion.tsx  (NOT primitives/MotionFloat.tsx)
// Calls: useIdleFloat()  (no args — defaults to motion.floatDuration + amplitude 8pt)
```

---

## Test Plan per Slice

### S1 — Monorepo Wiring
**Test approach:** Checkpoint probe (not a formal test file).
- Create `apps/mobile/src/probe.ts`:
  ```ts
  import type { Companion } from 'imaginary-friend-shared-types';
  export type _Probe = Companion;
  ```
- `pnpm turbo run typecheck --filter=imaginary-friend-mobile` must exit 0.
- Delete `probe.ts` after verification.

### S2 — Restyle Theme + Tokens (CT-3 tests 1 + 2 authored here)
**Test approach:** Inline node one-liner for dev confidence; formal assertions live in smoke.test.tsx (S7).  
Pre-write assertions (to drive theme design):
- `motion.floatDuration === 3200`
- `motion.rippleDuration === 1600`
- `motion.pulseDuration === 2400`
- `companionPalettes.pip.primary`, `.soft`, `.glow` are non-empty strings (and likewise for mochi, violet, sunny, minty) — the flat Restyle theme entries (`companionPipPrimary` etc.) derive from these.
- WCAG inline comments present for `ink` contrast on `surfaceCard`, each companion `primary`, each activity tint.

### S3 — Fonts, ThemeProvider & expo-router Skeleton (CT-3 test 5 precursor)
**Test approach:** Manual smoke.
- `npx expo start --web` renders without crash; "Home" visible in Nunito (distinct weight vs. system sans-serif).
- `pnpm turbo run typecheck --filter=imaginary-friend-mobile` exits 0.
- Font-load guard: insert artificial 500 ms delay before `fontsLoaded` truthy — blank screen holds (not a flash of content).

### S4 — Primitives (CT-3 test 5 authored here)
**Test approach:** Pre-write before impl (TDD).
- `<GradientBackground><Text variant="body">test</Text></GradientBackground>` renders not null.
- `<FrostedCard><Text variant="body">test</Text></FrostedCard>` renders not null.
- `GradientBackground` with `activityTint="activityStory"` renders not null (prop acceptance).
- `FrostedCard` with `intensity={60}` renders not null.

### S5 — Companion SVGs (CT-3 test 3 authored here)
**Test approach:** Pre-write before impl (TDD).
- For each of 5 companions: `render(<ThemeProvider theme={theme}><XxxSvg size={120} /></ThemeProvider>)` — not null.
- For each of 5 companions: `render(<ThemeProvider theme={theme}><XxxSvg size={60} /></ThemeProvider>)` — not null.
- `PipPalette.primary` is a non-empty string (palette export check).

### S6 — FloatingCompanion + useIdleFloat (CT-3 test 4 authored here)
**Test approach:** Pre-write before impl (TDD — Reviewer Finding "Reanimated mock" addressed in S7 setup).
- `render(<ThemeProvider theme={theme}><FloatingCompanion><PipSvg size={120} /></FloatingCompanion></ThemeProvider>)` — mounts without throwing (under mocked Reanimated).
- NF-4 dev-time gate: run Profiler/Flipper before PR-ready; confirm 60 fps on iPhone 11 class + Pixel 4a class. Not a CI gate.
- Device manual: "Reduce Motion" on → amplitude visibly halved, period visibly longer, companion NOT frozen.

### S7 — CI, Jest Smoke Harness & Dep-Allowlist (CT-3 all 5 tests finalised here)
**Test approach:** Formal Jest suite + CI dry-run.
- `pnpm --filter imaginary-friend-mobile test` exits 0 with exactly 5 passing tests.
- `pnpm --filter imaginary-friend-mobile lint` exits 0 with 0 warnings.
- `pnpm --filter imaginary-friend-mobile dep-allowlist` exits 0 on clean tree.
- Inject `"mixpanel-react-native": "*"` into `apps/mobile/package.json` deps temporarily → `dep-allowlist` exits 1 with a clear error naming the offender. Revert immediately.
- `turbo run build --filter=imaginary-friend-mobile` fails (non-zero) when `dep-allowlist` exits non-zero (confirms `imaginary-friend-mobile#build` dependsOn wiring).
- CI workflow YAML syntactically valid (GitHub Actions syntax check or `act` dry-run).

---

## Risks / Open Items

| # | Risk | Severity | Notes |
|---|------|----------|-------|
| R-1 | **pnpm hoist + Metro for `shared-types`** — pnpm symlink layout may require additional resolver config in addition to `watchFolders` | Med | If watchFolders alone is insufficient, add `resolver.nodeModulesPaths = [path.resolve(__dirname, '../../node_modules')]` in metro.config.js. |
| R-2 | **`react-native-svg` 15.12.1 vs peer `~15.13`** — package.json has `15.12.1`, intent §tech-stack says `~15.13` | Low | Pinned version should work; no API changes between .12 and .13. If typecheck fails, upgrade via `npx expo install react-native-svg`. |
| R-3 | **Gallery file conflict (S4 ‖ S5 fleet)** — both slices write to `gallery.tsx` | Med | Mitigated by GalleryPrimitivesSection / GalleryCompanionsSection component split. Whichever PR merges second does the final assembly. |
| R-4 | **Reanimated mock completeness** — `react-native-reanimated/mock` may not mock `withSequence` in older jest-expo versions | Low | If test 4 throws on `withSequence`, add a manual mock in `jestSetup.ts`. |
| R-5 | **`pnpm list --json` output schema change** — the dep-allowlist script depends on pnpm CLI JSON format | Low | Pin `pnpm/action-setup` to v4 with version 9 in CI. Verify locally before merge. |
| R-6 | **TypeScript version mismatch** — `apps/mobile` pins `typescript ~5.9.2`; `packages/shared-types` uses `5.6`; root uses `5.6` | Low | Accepted for feature 002 (shared-types not deeply consumed). Track as project-level debt; future fix via `pnpm.overrides.typescript`. |

None of the above are blockers for shipping feature 002. All are mitigated or accepted.

---

## Revision Log

Applied by crispy-plan (retry) on 2026-05-10 to address all findings from the review gate.

- **HIGH-1** — `AnimatedStyleProp<ViewStyle>` → `AnimatedStyle<ViewStyle>` (imported from `react-native-reanimated`). Updated: `useIdleFloat` contract in §S6, §Key Signatures hook, and S6.2 task description. The previous type does not exist in Reanimated 4.1.7; only `AnimatedStyle` is exported.

- **HIGH-2** — Restyle `BaseTheme.colors` must be `{[k: string]: string}`. Restructured so `palettes.ts` exports a `companionPalettes` constant (and `CompanionKey` type alias) as the standalone source of truth for companion hex values. The Restyle `theme.colors` block is now fully flat (15 `companionXxxYyy` string entries). Companion SVG components read from `companionPalettes[name]` rather than `useTheme().colors.companionXxx`. Updated: §S2 file descriptions, §Theme Shape key signatures, companion SVG table, S2.1–S2.4 tasks, S5.2–S5.6 tasks, S5.10 review criteria, S7.4 smoke test 1, theme barrel.

- **MEDIUM-1** — `useIdleFloat` call site unified. `FloatingCompanion` calls `useIdleFloat()` with no args (hook defaults to `motion.floatDuration`). The zero-arg invocation is the canonical form documented in plan prose, §FloatingCompanion Key Signatures, and S6.3 task.

- **MEDIUM-2** — `FloatingCompanion` reverted to `children: ReactNode` (honouring outline + spec CT-3 test 4 JSX wrapping form). Dropped `companion: ComponentType<CompanionProps>`. Updated: §S6 FloatingCompanion description, §FloatingCompanion Props key signatures, S6.1/S6.4 task code, S7.4 smoke test 4 render call.

- **MEDIUM-3** — NF-5 `maxWidth: 480` now has an implementation path. Added `ContentClamp.tsx` shared primitive to §S4 (plan description + S4.4a task); home screen (S4.6/S6.4) and both gallery sections (S4.5, S5.8) wrap content in `<ContentClamp>`. Review-criterion bullet added to S3.7, S4.8, and S5.10.

- **MEDIUM-4** — `GradientBackground.activityTint` narrowed from `keyof Theme['colors']` (too broad — admits companion/surface/text keys) to `type ActivityTint = 'activityStory' | 'activityMath' | 'activityArt' | 'activityExplore' | 'activitySleep'`. Updated §GradientBackground Props (both the file description and the Key Signatures section) and S4.2 task.

- **MEDIUM-5** — S1.6 typecheck probe changed from `pnpm --filter imaginary-friend-mobile typecheck` to `pnpm turbo run typecheck --filter=imaginary-friend-mobile` (respects `dependsOn: ["^build"]`, builds `shared-types` first). Added note that the direct `--filter` form works locally only when `packages/shared-types/dist/` already exists.

- **LOW-1** — R-1 Metro fallback corrected: `resolver.extraNodeModules` → `resolver.nodeModulesPaths = [path.resolve(__dirname, '../../node_modules')]` (the correct Metro API for pnpm workspace resolution).
