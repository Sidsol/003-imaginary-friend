# Outline: 002 Mobile Foundation & Design System

**Feature ID:** 002-mobile-foundation-and-design-system
**Project:** 003-imaginary-friend
**Phase:** 4 — Feature implementation
**Agent:** crispy-structure (autopilot)
**Date:** 2026-05-10
**Status:** Draft — ready for Plan

---

## Overview

| Field | Value |
|-------|-------|
| **Slice count** | 7 |
| **Total estimated effort** | ~11 story-points (1×S + 3×M + 2×L + 1×M) |
| **Parallelizable pairs** | 2 (S4 ‖ S5 after S3; S1 ‖ S2 at wave 1 with caveat — see Fleet Eligibility) |
| **Fleet eligible** | ✅ (S4 and S5 are fully independent once S3 merges) |
| **Architecture OQ closed** | OQ-09 (Reanimated 4 worklet validation) |
| **Architecture AP enforced** | AP-12 (dep-allowlist CI guard) |

### Wave Map

```
Wave 1:  S1 (monorepo wiring)  →  S2 (theme + tokens)  →  S3 (layout + ThemeProvider)
Wave 2:  S4 (primitives) ‖ S5 (companion SVGs)   [both depend on S3 only]
Wave 3:  S6 (FloatingCompanion + worklet)         [depends on S4 + S5]
Wave 4:  S7 (CI + Jest + dep-allowlist)           [depends on S6 — needs all components]
```

---

## Slice Catalog

---

### S1 — Monorepo Wiring {#s1}

**Goal:** Wire `apps/mobile` into the pnpm monorepo correctly so that (a) Metro can resolve `imaginary-friend-shared-types` from the workspace, (b) expo-router's file-based router activates, (c) `app.json` has the required `scheme` and `userInterfaceStyle` fields, and (d) the Turborepo `typecheck` task produces non-zero work for mobile.

**In scope:**
- `apps/mobile/metro.config.js` — new file; extends `expo/metro-config`; adds `watchFolders: [path.resolve(__dirname, '../..')]` (monorepo root) so Metro traverses the pnpm hoist tree for `imaginary-friend-shared-types`.
- `apps/mobile/babel.config.js` — new file; `babel-preset-expo` only; no Reanimated plugin (v4 + New Arch = worklets via Metro transformer, not Babel).
- `apps/mobile/package.json` — change `"main"` from `"index.ts"` → `"expo-router/entry"`; add `"imaginary-friend-shared-types": "workspace:*"` to `dependencies`; add `lint` and `test` script stubs (bodies: `echo "no lint yet"` / `echo "no tests yet"` — replaced in S7).
- `apps/mobile/app.json` — add `"scheme": "imaginaryfriend"`; add `"userInterfaceStyle": "automatic"`.
- `turbo.json` (root) — verify `typecheck` task `dependsOn: ["^build"]` is already present (no change expected); add `dep-allowlist` task shell (cache: false, inputs: `["package.json","pnpm-lock.yaml"]`) — body wired in S7.
- `pnpm install` re-run to link `imaginary-friend-shared-types`.

**Out of scope:** Theme, components, routing tree, CI workflow (those are S2–S7).

**Checkpoint criterion:** `pnpm --filter imaginary-friend-mobile typecheck` exits 0 after adding a one-line probe file `apps/mobile/src/probe.ts` containing `import type { Companion } from 'imaginary-friend-shared-types'; export type _Probe = Companion;`. Delete the probe file after the check.

**Estimated effort:** S (small — config files only, no logic)

**Depends on:** []

**Closes:** Research gaps 1, 2, 3, 7, 8, 10 (entry point, scheme, metro, babel, shared-types wiring); intent Risks: "wrong entry point", "missing scheme", "shared-types import failure"

---

### S2 — Restyle Theme + Tokens {#s2}

**Goal:** Define the complete typed design-token vocabulary in `@shopify/restyle`'s `createTheme` shape. No UI. No ThemeProvider mount yet (that is S3). This slice is pure TypeScript — it must typecheck cleanly and be importable by all subsequent slices.

**In scope:**
- `apps/mobile/src/theme/palettes.ts` — companion hex palettes (PipPalette, MochiPalette, VioletPalette, SunnyPalette, MintyPalette; each with `primary`, `soft`, `glow` keys); activity hex values (`activityStory`, `activityMath`, `activityArt`, `activityExplore`, `activitySleep`); surface tokens (`surfaceBase`, `surfaceCard`, `surfaceStrong`); text tokens (`ink`, `inkSubtle`). Inline WCAG 2.2 AA contrast ratio comments for `ink` on `surfaceCard`, `ink` on each companion `primary`, and `ink` on each activity tint (≥ 4.5:1 body, ≥ 3:1 large).
- `apps/mobile/src/theme/theme.ts` — `createTheme()` call consuming palettes; exports `theme`, `darkTheme` (dark-mode variant), and `Theme` type; `spacing` (xs/sm/md/lg/xl/xxl pt values); `borderRadii` (pill/card/companion); `typography` object (six Nunito variants: heading1 900/32, heading2 800/24, heading3 700/20, body 400/16, bodyBold 600/16, caption 400/12); `motion` named export (`floatDuration: 3200`, `rippleDuration: 1600`, `pulseDuration: 2400`) as `const` — co-located but NOT a `createTheme` variant key.
- `apps/mobile/src/theme/index.ts` — barrel re-exporting `Theme`, `theme`, `darkTheme`, `motion`, and all five `*Palette` constants.

**Out of scope:** ThemeProvider, fonts, any component, any screen.

**Checkpoint criterion:** `pnpm --filter imaginary-friend-mobile typecheck` exits 0; a minimal unit test (`node -e "const {theme,motion}=require('./src/theme/index'); console.assert(motion.floatDuration===3200)"`) prints no assertion errors (or equivalent ts-node one-liner).

**Estimated effort:** M (medium — colour math + WCAG verification + restyle typing)

**Depends on:** [S1] (needs `imaginary-friend-shared-types` workspace link for transitive TS resolution; needs `main` → `expo-router/entry` for Expo type augmentation to resolve cleanly)

**Closes:** Spec F-1 (theme definition), spec OQR-2 (motion token defaults), intent §Theme Architecture; Reviewer Finding [medium] "WCAG NF-1 contrast documentation"

---

### S3 — Fonts, ThemeProvider & expo-router Skeleton {#s3}

**Goal:** Boot the app end-to-end: fonts load, splash holds, ThemeProvider wraps the tree, two route slots exist (home and gallery stubs), and `expo start --web` renders Nunito text on a plain surface.

**In scope:**
- `apps/mobile/app/_layout.tsx` — root layout implementing the mount order from intent §Navigation Architecture:
  1. `SplashScreen.preventAutoHideAsync()` — imported from `'expo'` (not `'expo-splash-screen'`; Reviewer Finding [medium] "SplashScreen import path under Expo SDK 54").
  2. `useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black })`.
  3. Font-load guard: `if (!fontsLoaded) return null;` then `SplashScreen.hideAsync()` from `'expo'`.
  4. `GestureHandlerRootView` → `SafeAreaProvider` → `ThemeProvider theme={theme}` → `<Stack />`.
- `apps/mobile/app/(root)/index.tsx` — minimal home screen stub: `GradientBackground` placeholder (`<View style={{flex:1}}><Text variant="heading1">Home</Text></View>`); just enough to boot.
- `apps/mobile/app/(root)/gallery.tsx` — minimal gallery stub: `<ScrollView><Text variant="heading2">Gallery</Text></ScrollView>`; filled out in S4/S5.
- `apps/mobile/src/components/Text.tsx` — Restyle `Text` wrapping `createText(theme)` with `maxFontSizeMultiplier={1.5}` on the inner `RNText`; `allowFontScaling` NOT false (spec NF-3, Reviewer Finding [low] "Dynamic Type").

**Out of scope:** GradientBackground implementation (S4), FrostedCard (S4), companion SVGs (S5), FloatingCompanion (S6). The route stubs are intentionally minimal.

**Checkpoint criterion:** `npx expo start --web` renders without crash; the browser shows "Home" rendered in Nunito (visible weight difference vs. system sans-serif). `pnpm --filter imaginary-friend-mobile typecheck` exits 0.

**Estimated effort:** M (medium — provider wiring, font-load guard, splash-hold pattern)

**Depends on:** [S2] (needs `theme` and `darkTheme` to mount `ThemeProvider`)

**Closes:** Spec F-2 (font loading + guard), spec F-6 (routing skeleton), intent §Navigation Architecture; Research risks 1, 4, 5 (entry point, FOUT, splash-hold); Reviewer Finding [medium] "SplashScreen import path under Expo SDK 54"

---

### S4 — Primitives: GradientBackground + FrostedCard {#s4}

**Goal:** Deliver the two surface-layer primitives that every screen uses: the full-bleed multi-stop gradient background and the frosted-glass card. Gallery screen renders both.

**In scope:**
- `apps/mobile/src/components/primitives/GradientBackground.tsx` — wraps `expo-linear-gradient` `<LinearGradient>`; minimum 3 colour stops derived from `theme.colors.surface*` and the companion/activity palette; accepts optional `activityTint?: keyof Theme['colors']` that shifts one gradient stop; fills safe-area via `react-native-safe-area-context` `useSafeAreaInsets()` (edge-to-edge fill, not a wrapper — use `style={{paddingTop: insets.top, ...}}`); `style` prop forwarded.
- `apps/mobile/src/components/primitives/FrostedCard.tsx` — `expo-blur` `<BlurView intensity={intensity ?? 70} tint="light">` wrapped in a Restyle `<Box borderRadius="card" backgroundColor="surfaceCard">`; accepts `children`, `style`, optional `intensity: number`; no hardcoded dimensions; renders on both iOS (native blur) and Android (software fallback, expo-blur's Android implementation).
- `apps/mobile/src/components/primitives/index.ts` — barrel re-exporting both primitives.
- `apps/mobile/app/(root)/gallery.tsx` — expanded to render `<GradientBackground>` full-screen with a `<FrostedCard>` centred child showing `<Text variant="body">FrostedCard</Text>`; scroll view with token swatches and Nunito variant samples (filling spec F-6 gallery requirements for this slice's scope).
- `apps/mobile/app/(root)/index.tsx` — expanded to render `<GradientBackground>` + centred `<FrostedCard>` with placeholder text (FloatingCompanion added in S6).

**Out of scope:** Companion SVGs (S5), FloatingCompanion (S6), activity tint pill badges (S5 gallery pass adds them).

**Checkpoint criterion:** Gallery screen renders `GradientBackground` full-screen with the multi-stop gradient visible AND a `FrostedCard` with frosted surface visible (blur effect on iOS; software-fallback on Android). `pnpm --filter imaginary-friend-mobile typecheck` exits 0.

**Estimated effort:** M (medium — gradient math, BlurView Android fallback behaviour)

**Depends on:** [S3] (ThemeProvider must be mounted; routes must exist)

**Parallelizable with:** S5 (both depend only on S3; no shared files)

**Closes:** Spec F-3 (gradient background), spec F-4 (frosted card); intent §Module Layout primitives/

---

### S5 — Companion SVGs: Pip, Mochi, Violet, Sunny, Minty {#s5}

**Goal:** Deliver five `react-native-svg` companion components with distinct palettes wired through the Restyle theme. Gallery screen shows all five side-by-side at two sizes.

**In scope:**
- `apps/mobile/src/components/companions/Pip.tsx` — `PipSvg` default export; `PipPalette` named export; `size=120`, `style?` props; palette read via `useTheme().colors.companionPip`; inline `react-native-svg` JSX (`Svg`, `Path`, `Circle`, `G`, `Defs`, `LinearGradient` as needed); pure (no animation, no state).
- `apps/mobile/src/components/companions/Mochi.tsx` — `MochiSvg` + `MochiPalette`; `colors.companionMochi`.
- `apps/mobile/src/components/companions/Violet.tsx` — `VioletSvg` + `VioletPalette`; `colors.companionViolet`.
- `apps/mobile/src/components/companions/Sunny.tsx` — `SunnySvg` + `SunnyPalette`; `colors.companionSunny`.
- `apps/mobile/src/components/companions/Minty.tsx` — `MintySvg` + `MintyPalette`; `colors.companionMinty`.
- `apps/mobile/src/components/companions/index.ts` — barrel re-exporting all five defaults and all five `*Palette` constants.
- `apps/mobile/app/(root)/gallery.tsx` — append companion section: renders all 5 companions at `size={120}` and `size={60}` side-by-side; renders activity tint pill badges (`activityStory`…`activitySleep`); confirms distinct primary fill per companion via visual inspection row.

**Out of scope:** FloatingCompanion animation (S6), companion picker UX (feature 006). Companion shapes may be simplified geometric representations (circles, rounded blobs) since pixel-perfect artwork is a design asset not a code asset — use placeholder shapes that are clearly distinct per companion and correctly palette-wired.

**Checkpoint criterion:** Gallery screen shows 5 companion SVGs each with a visually distinct primary fill colour matching its theme palette. All five render at `size={120}` and `size={60}` without error. `pnpm --filter imaginary-friend-mobile typecheck` exits 0.

**Estimated effort:** L (large — five components × palette wiring × SVG geometry; though shapes may be simplified)

**Depends on:** [S3] (ThemeProvider must be mounted; `useTheme()` requires it)

**Parallelizable with:** S4 (both depend only on S3; no shared files)

**Closes:** Spec F-5 (five companion SVG components), spec US-02 (companion identity foundations); intent §SVG Companion Architecture

---

### S6 — FloatingCompanion + useIdleFloat Worklet (closes OQ-09) {#s6}

**Goal:** Wire Reanimated 4's UI-thread worklet to one companion. Prove OQ-09: the v4 `useSharedValue` + `useAnimatedStyle` + `withRepeat` + `withTiming` pattern works end-to-end. Implement reduced-motion fallback per architecture §7.

**In scope:**
- `apps/mobile/src/hooks/useIdleFloat.ts` — `useIdleFloat(duration: number)` hook; returns `{ animatedStyle }`.
  - Two-effect pattern for reduced-motion (Reviewer Finding [low] "useIdleFloat reduced-motion async race"):
    - Effect 1: `AccessibilityInfo.addEventListener('reduceMotionChanged', ...)` + initial `AccessibilityInfo.isReduceMotionEnabled()` async call → sets `reduceMotion` state.
    - Effect 2: depends on `[reduceMotion, duration]`; sets `amplitude` (8 pt normal / 4 pt reduced) and `effectiveDuration` (duration normal / duration×2 reduced); calls `withRepeat(withSequence(withTiming(-amplitude, …), withTiming(amplitude, …)), -1, true)` on a `useSharedValue(0)`.
  - Companion is NEVER frozen (architecture §7 explicit — amplitude halved, NOT zeroed).
  - Uses Reanimated 4 stable API only: `useSharedValue`, `useAnimatedStyle`, `withRepeat`, `withTiming`, `withSequence`. No `cancelAnimation` / `useAnimatedReaction` (v3 patterns).
- `apps/mobile/src/components/FloatingCompanion.tsx` — wraps `children` in a Reanimated `Animated.View` using `animatedStyle` from `useIdleFloat(motion.floatDuration)`. Accepts `children: ReactNode`, `style?: StyleProp<ViewStyle>`. Path is `src/components/FloatingCompanion.tsx` (spec F-7 path, not `primitives/MotionFloat.tsx` — Reviewer Finding [medium] "Component naming/path inconsistency").
- `apps/mobile/app/(root)/index.tsx` — mount `<FloatingCompanion><PipSvg size={120} /></FloatingCompanion>` centred on the gradient background inside a `FrostedCard`.

**Out of scope:** `rippleDuration` and `pulseDuration` worklets (feature 009); any other companions floating (feature 009); Profiler/Flipper performance measurement is a dev-time gate, not a CI gate (spec NF-4).

**Checkpoint criterion:** Home screen shows `PipSvg` floating vertically on device/simulator. With iOS/Android "Reduce Motion" enabled, the float is visibly less amplitude. `pnpm --filter imaginary-friend-mobile typecheck` exits 0. (Jest mount smoke test added in S7.)

**Estimated effort:** M (medium — worklet plumbing, reduced-motion two-effect pattern, Reanimated 4 API validation)

**Depends on:** [S4, S5] (needs `FrostedCard` from S4 for home screen layout; needs `PipSvg` from S5 for the FloatingCompanion payload)

**Closes:** Architecture OQ-09 (Reanimated 4 worklet validation); spec F-7 (idle-float worklet); spec NF-2 (reduced-motion fallback); Reviewer Findings [medium] "Component naming/path inconsistency", [low] "useIdleFloat reduced-motion async race"

---

### S7 — CI, Jest Smoke Harness & Dep-Allowlist Enforcement {#s7}

**Goal:** Ship a green, mandatory CI pipeline. Every subsequent feature merges into a green baseline: typecheck + lint + Jest smoke + dep-allowlist. AP-12 is actively enforced. OQ-09 is smoke-tested under mocked Reanimated.

**In scope:**
- **Dev dependencies** (add to `apps/mobile/package.json` devDependencies): `jest-expo`, `@testing-library/react-native`, `@types/jest` (Reviewer Finding [medium] "Jest test setup missing devDeps + Reanimated mock").
- `apps/mobile/jest.config.js` — `preset: 'jest-expo'`; `setupFiles: ['<rootDir>/jestSetup.ts']`; `transformIgnorePatterns` covering `react-native-reanimated` and `react-native-svg` (standard jest-expo pattern).
- `apps/mobile/jestSetup.ts` — `import 'react-native-reanimated/mock';` (Reviewer Finding [medium] "Jest test setup missing devDeps + Reanimated mock"); any other global mock setup.
- `apps/mobile/src/__tests__/smoke.test.tsx` (spec CT-3 path — Reviewer Finding [low] "Smoke-test path"):
  1. **Theme token completeness** — imports `theme`; asserts `companionPip`, `companionMochi`, `companionViolet`, `companionSunny`, `companionMinty`, all five activity tints, `surfaceBase`, `surfaceCard`, `surfaceStrong`, `ink` are defined and non-empty strings.
  2. **Motion token values** — asserts `motion.floatDuration === 3200`, `motion.rippleDuration === 1600`, `motion.pulseDuration === 2400`.
  3. **Companion SVG renders** — for each of the five, `render(<ThemeProvider theme={theme}><XxxSvg size={120} /></ThemeProvider>)` and `expect(result).not.toBeNull()`.
  4. **FloatingCompanion worklet smoke test** — `render(<ThemeProvider theme={theme}><FloatingCompanion><PipSvg size={120} /></FloatingCompanion></ThemeProvider>)` — asserts no throw (OQ-09 CI validation under mock). Per Reviewer Finding [medium]: scope claim is "mounts without throw under mocked Reanimated"; device-level v4 worklet validation is a dev-time check via Profiler.
  5. **FrostedCard renders** — `render(<ThemeProvider theme={theme}><FrostedCard><Text variant="body">test</Text></FrostedCard></ThemeProvider>)` — asserts not null.
- `apps/mobile/.eslintrc.js` — extends `expo`, `plugin:@typescript-eslint/recommended`, `plugin:react-hooks/recommended`; `--max-warnings 0`.
- `apps/mobile/package.json` — replace `lint` stub with `eslint . --ext .ts,.tsx --max-warnings 0`; replace `test` stub with `jest --passWithNoTests`.
- `apps/mobile/scripts/check-dep-allowlist.mjs` — Node ESM script; runs `pnpm list --json --depth Infinity --filter imaginary-friend-mobile`; asserts absence of: `mixpanel-react-native`, `@amplitude/analytics-react-native`, `@amplitude/react-native`, `firebase` (only when it resolves `@firebase/analytics`), `@segment/analytics-react-native`, `posthog-react-native`, `@heap/react-native-heap`, `@sentry/react-native` entirely at PoC scope (Reviewer Finding [medium] "AP-12 Sentry carve-out unimplementable via dep-tree alone" — simplest: prohibit entire package; revisit if/when error monitoring is intentionally added); exits 1 with human-readable report listing offenders; exits 0 if clean.
- `turbo.json` (root) — fill in `dep-allowlist` task body: `{ "dependsOn": [], "cache": false, "inputs": ["package.json", "pnpm-lock.yaml"] }`; add **package-scoped** override: `"imaginary-friend-mobile#build": { "dependsOn": ["dep-allowlist", "^build"] }` (Reviewer Finding [medium] "Turbo dep-allowlist wiring must be package-scoped" — do NOT touch the global `build` task; that would break gateway and shared-types builds).
- `.github/workflows/mobile-ci.yml` — new file (`.github/` directory does not exist yet — create it):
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
        - run: pnpm turbo run typecheck lint test dep-allowlist --filter=imaginary-friend-mobile...
  ```
  Note: `--filter=imaginary-friend-mobile...` (trailing `...`) selects the package and its workspace dependencies upstream, which is the correct Turbo v2 direction for "build everything this package needs" (Reviewer Finding [low] "CI --filter direction" — trailing `...` is the correct form; the intent doc had it correct, just worth noting in implementation comment).
- `apps/mobile/package.json` — add `dep-allowlist` script: `"dep-allowlist": "node scripts/check-dep-allowlist.mjs"`.
- Root `package.json` scripts — verify `turbo run typecheck`, `turbo run lint`, `turbo run test` delegate correctly (no change expected; document in PR).

**Out of scope:** EAS Build configuration (feature 008 / CI feature), Maestro E2E, `axe-react-native` (Post-MVP), screenshot diffing (Post-MVP).

**Checkpoint criterion:** `pnpm --filter imaginary-friend-mobile test` exits 0 with 5 passing tests. `pnpm --filter imaginary-friend-mobile lint` exits 0. `pnpm --filter imaginary-friend-mobile dep-allowlist` exits 0. Manually inject `"mixpanel-react-native": "*"` into `apps/mobile/package.json` dependencies and run `dep-allowlist` — it exits 1 with a clear error. CI workflow file is present and syntactically valid (`act` dry-run or GitHub Actions syntax check).

**Estimated effort:** L (large — many moving parts: devDeps, jest config, eslint config, CI workflow, allowlist script, turbo wiring)

**Depends on:** [S6] (smoke test needs `FloatingCompanion`, all companions, `FrostedCard`, `GradientBackground`, `Text`, and the theme — all delivered across S2–S6)

**Closes:** Spec CT-1 (Turborepo affected-graph), spec CT-2 (pnpm scripts), spec CT-3 (Jest smoke tests), spec CT-4 (ESLint), spec CT-5 (dep-allowlist); architecture AP-12 enforcement; Reviewer Findings [medium] "AP-12 Sentry carve-out", [medium] "Jest test setup missing devDeps + Reanimated mock", [medium] "Turbo dep-allowlist wiring must be package-scoped", [low] "Smoke-test path", [low] "NF-4 (60 fps) gate not surfaced in intent" (documents dev-time gate)

---

## Slice Dependency Graph {#slice-dependency-graph}

```yaml
slices:
  - id: S1
    label: Monorepo Wiring
    depends_on: []
    parallelizable_with: []
    effort: S
    wave: 1

  - id: S2
    label: Restyle Theme + Tokens
    depends_on: [S1]
    parallelizable_with: []
    effort: M
    wave: 1

  - id: S3
    label: Fonts + ThemeProvider + expo-router Skeleton
    depends_on: [S2]
    parallelizable_with: []
    effort: M
    wave: 1

  - id: S4
    label: Primitives (GradientBackground + FrostedCard)
    depends_on: [S3]
    parallelizable_with: [S5]
    effort: M
    wave: 2

  - id: S5
    label: Companion SVGs (Pip, Mochi, Violet, Sunny, Minty)
    depends_on: [S3]
    parallelizable_with: [S4]
    effort: L
    wave: 2

  - id: S6
    label: FloatingCompanion + useIdleFloat Worklet
    depends_on: [S4, S5]
    parallelizable_with: []
    effort: M
    wave: 3

  - id: S7
    label: CI + Jest Smoke Harness + Dep-Allowlist
    depends_on: [S6]
    parallelizable_with: []
    effort: L
    wave: 4
```

---

## Context-Management Notes

### What each slice's implementer MUST read

| Slice | Must read | Can skip |
|-------|-----------|----------|
| **S1** | `research.md` (all gaps), `intent.md` §Navigation Architecture §Babel/Metro §Affected Repos, `architecture.md` §3 build/package row | `spec.md` F-3 through F-7, all CI sections |
| **S2** | `spec.md` F-1 (theme definition), `intent.md` §Theme Architecture, `architecture.md` §3 Mobile theming row, `docs/Imaginary-friend-child-design/colors_and_type.css` | `spec.md` F-2 through F-7, research.md |
| **S3** | `spec.md` F-2 F-6 NF-3 NF-5, `intent.md` §Navigation Architecture, Reviewer Findings for S3 (SplashScreen import path), `architecture.md` §3 Mobile framework row | `spec.md` F-3 through F-5 F-7, CI sections |
| **S4** | `spec.md` F-3 F-4, `intent.md` §Module Layout primitives/, `architecture.md` §3 Mobile theming row (expo-linear-gradient, expo-blur) | `spec.md` F-5 F-6 F-7, all CI sections, research.md |
| **S5** | `spec.md` F-5 US-02, `intent.md` §SVG Companion Architecture, `src/theme/palettes.ts` (from S2), `architecture.md` §3 Mobile theming row (react-native-svg) | `spec.md` F-3 F-4 F-6 F-7, all CI sections, research.md |
| **S6** | `spec.md` F-7 NF-2 NF-4, `intent.md` §Reanimated v4 Wiring §`useIdleFloat` Hook Contract, Reviewer Findings [medium/low] for S6, `architecture.md` §7 (accessibility — reduced-motion, Dynamic Type), OQ-09 | `spec.md` F-1 through F-5, CI sections, research.md |
| **S7** | `spec.md` CT-1 through CT-5, `intent.md` §CI Architecture §AP-12 Enforcement, ALL Reviewer Findings, `architecture.md` §9 AP-12 | `spec.md` F-1 through F-7, research.md (already absorbed) |

### Artifacts safe to skip if context is tight

- `research.md` — all factual gaps have been absorbed into intent.md and this outline. Slices S2–S7 can skip it.
- `architecture.md` §§1–2 (architecture options), §§4–6 (repositories, data model, streaming pipeline), §8 (costs), §10 (OQs other than OQ-09). S6 needs OQ-09; S7 needs AP-12 from §9 only.
- `spec.md` "Out of Scope" and "Open Questions Resolved" sections once acknowledged in S1.

---

## Fleet Eligibility

**Fleet-eligible slices:** S4 and S5

At Wave 2, both S4 and S5 are `READY` simultaneously (both depend only on S3). They share zero files (S4 owns `src/components/primitives/`, S5 owns `src/components/companions/`; S5's gallery additions to `app/(root)/gallery.tsx` and S4's gallery additions are the only potential conflict — implementers MUST coordinate that S4 owns the first gallery stub expansion and S5 appends a companion section, OR use separate gallery helper components to eliminate the file conflict).

**Fleet recommendation:**
```yaml
fleet:
  wave: 2
  parallel_slices: [S4, S5]
  shared_file_risk: app/(root)/gallery.tsx
  mitigation: S4 implementer creates a GalleryPrimitivesSection component; S5 implementer creates a GalleryCompanionsSection component; both are assembled in gallery.tsx by whichever PR merges second (or a brief integration step).
```

S1+S2 are logically sequential (S2 has no value without S1's typecheck gate) and S3 depends on S2, so Wave 1 is a chain. S6 and S7 are also chains (S6 on S4+S5 fan-in; S7 on S6). Only Wave 2 has a genuine fleet opportunity.

---

## Reviewer Findings Carry-Forward

The following intent-level Reviewer Findings are distributed across slices:

| Finding | Severity | Addressed in |
|---------|----------|--------------|
| Component naming/path inconsistency (`FloatingCompanion.tsx` not `MotionFloat.tsx`) | medium | S6 |
| AP-12 Sentry carve-out unimplementable via dep-tree → prohibit `@sentry/react-native` entirely at PoC | medium | S7 |
| Smoke-test path → `src/__tests__/smoke.test.tsx` (spec path) | low | S7 |
| NF-4 (60 fps) dev-time gate not surfaced → document Profiler requirement in hook contract | low | S6 (hook contract comment) + S7 (CI comment that NF-4 is dev-time only) |
| `useIdleFloat` reduced-motion async race → two-effect pattern | low | S6 |
| Turbo `dep-allowlist` wiring must be package-scoped (`imaginary-friend-mobile#build`) | medium | S7 |
| Jest devDeps + Reanimated mock (`jest-expo`, `@testing-library/react-native`, `@types/jest`, `jestSetup.ts`) | medium | S7 |
| `SplashScreen` import from `'expo'` not `'expo-splash-screen'`; `expo-router/entry` already calls `preventAutoHideAsync()` | medium | S3 |
| CI `--filter` direction (trailing `...`) | low | S7 (comment in workflow YAML) |

All 9 findings are assigned to a slice. No finding is deferred past S7.
