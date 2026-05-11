# Tasks: 002 Mobile Foundation & Design System

**Feature ID:** 002-mobile-foundation-and-design-system
**Project:** 003-imaginary-friend
**Phase:** 4 — Feature implementation
**Agent:** crispy-plan (autopilot)
**Date:** 2026-05-10
**Status:** Ready for Implementation

---

## Legend

- `[test]` — write tests BEFORE the implementation (TDD red phase)
- `[impl]` — implement the feature under the tests (TDD green phase)
- `[chore]` — non-feature work: dependency install, typecheck run, probe verification, config wiring
- `[review]` — spec-review + code-review gate closing the slice (per SUBAGENTS.md §9)
- `[P]` — parallelizable: this task belongs to a slice that runs concurrently with another slice (Wave 2: S4 ‖ S5)
- `P1` — must ship (blocking for all downstream features)
- `P2` — should ship (quality / UX completeness; can be fast-followed)
- `P3` — nice to have

**Wave Map:**
```
Wave 1: S1 → S2 → S3   (sequential chain; each depends on prior)
Wave 2: S4 ‖ S5         (fully independent; both depend on S3 only)
Wave 3: S6              (fan-in from S4 + S5)
Wave 4: S7              (depends on S6; all components must exist)
```

---

## S1 — Monorepo Wiring

> **Goal:** Wire `apps/mobile` into the pnpm monorepo so Metro resolves `imaginary-friend-shared-types`, expo-router's file-router activates, `app.json` has the required fields, and the Turborepo `dep-allowlist` task shell exists.
>
> **Reads:** `research.md` (all gaps), `intent.md` §Navigation Architecture §Babel/Metro §Affected Repos, `architecture.md` §3 build/package row, `plan.md` §S1.

---

**[S1.1] [impl] P1** Create `apps/mobile/metro.config.js` — extends `expo/metro-config`; sets `config.watchFolders = [path.resolve(__dirname, '../..')]` so Metro traverses the pnpm-hoisted workspace root and can resolve `imaginary-friend-shared-types`.

**[S1.2] [impl] P1** Create `apps/mobile/babel.config.js` — `babel-preset-expo` only; no `react-native-reanimated/plugin` entry (Reanimated 4 + New Arch uses Metro transformer, not Babel plugin).

**[S1.3] [impl] P1** Update `apps/mobile/package.json`:
- Change `"main"` from `"index.ts"` → `"expo-router/entry"` (activates expo-router 6 file-based router).
- Add `"imaginary-friend-shared-types": "workspace:*"` to `dependencies`.
- Add script stubs: `"lint": "echo \"no lint yet\""`, `"test": "echo \"no tests yet\""`.

**[S1.4] [impl] P1** Update `apps/mobile/app.json`:
- Add `"scheme": "imaginaryfriend"` (required by expo-router 6 for deep-link/universal-link support; absence causes runtime warnings).
- Change `"userInterfaceStyle"` from `"light"` → `"automatic"` (enables system dark-mode signalling).

**[S1.5] [impl] P1** Update root `turbo.json` — add `dep-allowlist` task shell:
```jsonc
"dep-allowlist": { "dependsOn": [], "cache": false, "inputs": ["package.json", "pnpm-lock.yaml"] }
```
This shell is filled with the mobile package-scoped override in S7.

**[S1.6] [chore] P1** Run `pnpm install` from repo root to link `imaginary-friend-shared-types` workspace symlink. Create probe file `apps/mobile/src/probe.ts`:
```ts
import type { Companion } from 'imaginary-friend-shared-types';
export type _Probe = Companion;
```
Run `pnpm turbo run typecheck --filter=imaginary-friend-mobile` — must exit 0 (Turbo respects `dependsOn: ["^build"]` and builds `shared-types` first; the direct `pnpm --filter` form also works locally when `packages/shared-types/dist/` already exists). Delete `probe.ts`.

**[S1.7] [review] P1** Spec-review + code-review for S1. Verify: `main` is `expo-router/entry`; `scheme` present; `watchFolders` covers repo root; no Reanimated plugin in babel config; `dep-allowlist` task shell in turbo.json; probe verified and deleted.

---

## S2 — Restyle Theme + Tokens

> **Goal:** Define the complete typed design-token vocabulary. No UI. Pure TypeScript — must typecheck cleanly and be importable by all subsequent slices.
>
> **Reads:** `spec.md` F-1 NF-1 OQR-2, `intent.md` §Theme Architecture, `architecture.md` §3 Mobile theming row, `plan.md` §S2 + §Key Signatures.

---

**[S2.1] [test] P1** Pre-write token assertions to drive the theme design (these become CT-3 tests 1+2 in S7). Write an informal `src/theme/__tests__/theme.spec.ts` with:
- `motion.floatDuration === 3200`, `motion.rippleDuration === 1600`, `motion.pulseDuration === 2400`.
- `companionPalettes.pip.primary`, `.soft`, `.glow` are non-empty strings (likewise for mochi, violet, sunny, minty). Note: the Restyle theme stores these as flat keys (`companionPipPrimary`, etc.); `companionPalettes` is the standalone constant, not inside `theme.colors`.
- All five activity tint keys, all three surface keys, `ink`, `inkSubtle` are non-empty strings in `theme.colors`.
This file is a design-time aid; it will be superseded by `smoke.test.tsx` in S7 (delete after S7 lands).

**[S2.2] [impl] P1** Create `apps/mobile/src/theme/palettes.ts` — define the `companionPalettes` constant (`{ pip, mochi, violet, sunny, minty: { primary, soft, glow } } as const`) and export `CompanionKey = keyof typeof companionPalettes`. Also export convenience aliases `PipPalette = companionPalettes.pip`, etc. Define `activityColors`, `surfaceColors`, `textColors` raw hex constants. `companionPalettes` is the **sole source of truth** for companion hex values — the Restyle theme reads from it for its flat entries. Add inline WCAG 2.2 AA contrast ratio comments (≥ 4.5:1 body, ≥ 3:1 large) for `ink` on `surfaceCard`, `ink` on each companion `primary`, `ink` on each activity tint.

**[S2.3] [impl] P1** Create `apps/mobile/src/theme/theme.ts` — `createTheme()` call with **flat string colors only** (Restyle 2.4.5 enforces `BaseTheme.colors: {[k: string]: string}`). Companion accent entries are flat: `companionPipPrimary`, `companionPipSoft`, `companionPipGlow`, …, `companionMintyGlow` (15 entries total, populated from `companionPalettes`). Export `theme`, `darkTheme` (dark-mode variant), `Theme` type, and `motion` as const (`floatDuration: 3200`, `rippleDuration: 1600`, `pulseDuration: 2400`). Include `spacing`, `borderRadii`, and `typography` token namespaces per plan.md §Theme Shape. `motion` is a plain named export alongside the theme, NOT a `createTheme` variant key.

**[S2.4] [impl] P1** Create `apps/mobile/src/theme/index.ts` — barrel re-exporting `Theme`, `theme`, `darkTheme`, `motion`, `companionPalettes`, `CompanionKey`, and all five `*Palette` constants from `palettes.ts`.

**[S2.5] [chore] P1** Run `pnpm --filter imaginary-friend-mobile typecheck` — must exit 0. Spot-check motion tokens: `node -e "const {motion}=require('./apps/mobile/src/theme/index'); console.assert(motion.floatDuration===3200,'floatDuration')"` (or ts-node equivalent). Fix any type errors before proceeding.

**[S2.6] [review] P1** Spec-review + code-review for S2. Verify: `createTheme` colors are flat strings only (no nested objects — Restyle BaseTheme constraint); `companionPalettes` exported from `palettes.ts` with all 5 companions × 3 tints; WCAG comments present; `motion` is a plain named export (not a Restyle variant key); `darkTheme` defined; all 15 flat companion accent keys, all five activity tint keys, all three surface keys, `ink`/`inkSubtle` present; `companionPalettes` and `CompanionKey` re-exported from barrel; typecheck clean.

---

## S3 — Fonts, ThemeProvider & expo-router Skeleton

> **Goal:** Boot the app end-to-end: fonts load with splash-hold guard, ThemeProvider wraps the tree, two route stubs exist, and `expo start --web` renders Nunito text without crash.
>
> **Reads:** `spec.md` F-2 F-6 NF-3 NF-5, `intent.md` §Navigation Architecture, Reviewer Findings for S3 (SplashScreen import path), `plan.md` §S3.

---

**[S3.1] [test] P1** Pre-write font-load guard test (design-time aid; superseded by smoke.test.tsx in S7). Confirm the sentinel: app must render `null` until `fontsLoaded === true`. Document the manual verification steps: insert artificial `await new Promise(r => setTimeout(r, 500))` before the `fontsLoaded` check and observe the splash screen holds (no blank React view flash).

**[S3.2] [impl] P1** Create `apps/mobile/app/_layout.tsx` — root layout implementing this mount order:
1. `SplashScreen.hideAsync()` imported from **`'expo'`** (NOT `'expo-splash-screen'`). `preventAutoHideAsync()` is already called by `expo-router/entry` — do NOT call it again in `_layout.tsx`.
2. `useFonts({ Nunito_400Regular, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold, Nunito_900Black })` from `@expo-google-fonts/nunito`.
3. Font-load guard: `if (!fontsLoaded) return null;` then `await SplashScreen.hideAsync()`.
4. `<GestureHandlerRootView style={{ flex: 1 }}>` → `<SafeAreaProvider>` → `<ThemeProvider theme={theme}>` → `<Stack />`.

**[S3.3] [impl] P1** Create `apps/mobile/src/components/Text.tsx` — Restyle `createText(theme)` wrapper. Set `maxFontSizeMultiplier={1.5}` on inner `RNText` (spec NF-3 Dynamic Type cap at 1.5×). `allowFontScaling` must NOT be set to `false`.

**[S3.4] [impl] P1** Create `apps/mobile/app/(root)/index.tsx` — minimal home screen stub:
```tsx
export default function HomeScreen() {
  return (
    <View style={{ flex: 1 }}>
      <Text variant="heading1">Home</Text>
    </View>
  );
}
```
Will be expanded in S4 (where `<ContentClamp>` is introduced and wraps content for NF-5 maxWidth: 480pt) and S6 (FloatingCompanion). S3 deliberately stays primitive-free to avoid a forward dependency on S4.2a.

**[S3.5] [impl] P1** Create `apps/mobile/app/(root)/gallery.tsx` — minimal gallery stub:
```tsx
export default function GalleryScreen() {
  return <ScrollView><Text variant="heading2">Gallery</Text></ScrollView>;
}
```
Will be expanded in S4 (GalleryPrimitivesSection) and S5 (GalleryCompanionsSection).

**[S3.6] [chore] P1** Run `pnpm turbo run typecheck --filter=imaginary-friend-mobile` — must exit 0. Run `npx expo start --web` (from `apps/mobile`); browser must render "Home" in Nunito (visibly heavier weight than system sans-serif). Verify no crash on route `/gallery`.

**[S3.7] [review] P1** Spec-review + code-review for S3. Verify: `SplashScreen.hideAsync` imported from `'expo'` (not `'expo-splash-screen'`); `preventAutoHideAsync` NOT called in `_layout.tsx`; `ThemeProvider` wraps `Stack`; `Text` has `maxFontSizeMultiplier={1.5}`; both route files exist; font-load guard returns `null` before fonts ready. (NF-5 ContentClamp wrapping is verified at S4.8 once the primitive exists — intentionally NOT a S3 criterion.)

---

## S4 — Primitives: GradientBackground + FrostedCard *(Wave 2 — parallel with S5)*

> **Goal:** Deliver `GradientBackground` and `FrostedCard` surface primitives. Gallery screen renders both.
>
> **Reads:** `spec.md` F-3 F-4, `intent.md` §Module Layout primitives/, `architecture.md` §3 Mobile theming row (expo-linear-gradient, expo-blur), `plan.md` §S4.
>
> ⚠️ **Fleet coordination:** S4 owns `GalleryPrimitivesSection`. Do NOT directly expand the gallery `ScrollView` body — extract the section into its own component `src/components/GalleryPrimitivesSection.tsx` and import it into `gallery.tsx`. This prevents merge conflicts with S5 which writes `GalleryCompanionsSection`.

---

**[S4.1] [test] P1 [P]** Pre-write `GradientBackground` and `FrostedCard` render tests. Write `src/components/primitives/__tests__/primitives.spec.tsx`:
- `render(<ThemeProvider theme={theme}><GradientBackground /></ThemeProvider>)` — not null.
- `render(<ThemeProvider theme={theme}><GradientBackground activityTint="activityStory" /></ThemeProvider>)` — not null (use the narrow `ActivityTint` union value, not an arbitrary `keyof Theme['colors']`).
- `render(<ThemeProvider theme={theme}><FrostedCard><Text variant="body">x</Text></FrostedCard></ThemeProvider>)` — not null.
- `render(<ThemeProvider theme={theme}><FrostedCard intensity={60}><Text variant="body">x</Text></FrostedCard></ThemeProvider>)` — not null.
- `render(<ContentClamp><Text variant="body">x</Text></ContentClamp>)` — not null.
These tests become part of the rationale for smoke.test.tsx test #5 in S7.

**[S4.2] [impl] P1 [P]** Create `apps/mobile/src/components/primitives/GradientBackground.tsx`:
- Wraps `expo-linear-gradient` `<LinearGradient>` with minimum 3 colour stops from `theme.colors.surfaceBase` + palette.
- Accepts `stops?: 'home' | 'gallery'` (preset stop configuration; defaults to `'home'`) and `activityTint?: ActivityTint` where `type ActivityTint = 'activityStory' | 'activityMath' | 'activityArt' | 'activityExplore' | 'activitySleep'` (narrow union — NOT `keyof Theme['colors']`; blends an activity colour into one stop per spec F-3).
- Uses `useSafeAreaInsets()` for edge-to-edge fill (`paddingTop: insets.top`, etc.).
- Forwards `children` and `style`.

**[S4.2a] [impl] P1 [P]** Create `apps/mobile/src/components/primitives/ContentClamp.tsx` — NF-5 max-width centering primitive:
```tsx
export default function ContentClamp({ children, style }: ContentClampProps) {
  return (
    <View style={[{ width: '100%', maxWidth: 480, alignSelf: 'center' }, style]}>
      {children}
    </View>
  );
}
```
Used by home screen and both gallery sections to prevent stretched layouts on tablets and landscape phones.

**[S4.3] [impl] P1 [P]** Create `apps/mobile/src/components/primitives/FrostedCard.tsx`:
- `<BlurView intensity={intensity ?? 70} tint={tint ?? 'light'}>` inside `<Box borderRadius="card" backgroundColor="surfaceCard">` from `@shopify/restyle`.
- Accepts `intensity?: number`, `tint?: 'light' | 'dark'`, `padding?: keyof Theme['spacing']`, `children`, `style`.
- No hardcoded dimensions (caller-driven size per spec F-4).
- Must render on iOS (native blur) and Android (`expo-blur` software fallback).

**[S4.4] [impl] P1 [P]** Create `apps/mobile/src/components/primitives/index.ts` — barrel re-exporting `GradientBackground`, `FrostedCard`, and `ContentClamp`.

**[S4.5] [impl] P2 [P]** Create `apps/mobile/src/components/GalleryPrimitivesSection.tsx` — renders `GradientBackground` + centred `FrostedCard` + surface token swatches + all six Nunito variant samples using the `Text` component. Wrap the section content in `<ContentClamp>` (NF-5 maxWidth: 480pt clamp). Import into `apps/mobile/app/(root)/gallery.tsx`.

**[S4.6] [impl] P2 [P]** Expand `apps/mobile/app/(root)/index.tsx`:
- `<GradientBackground>` full-screen.
- `<ContentClamp>` centred wrapper (NF-5 maxWidth: 480pt).
- Centred `<FrostedCard>` with placeholder `<Text variant="body">Loading companion…</Text>`.
- FloatingCompanion slot added in S6.

**[S4.7] [chore] P1 [P]** Run `pnpm --filter imaginary-friend-mobile typecheck` — must exit 0. Manual verify: gallery and home screens render without crash.

**[S4.8] [review] P1 [P]** Spec-review + code-review for S4. Verify: `GradientBackground` uses `useSafeAreaInsets`; `activityTint` prop is typed as `ActivityTint` union (not `keyof Theme['colors']`); `FrostedCard` uses `Box borderRadius="card" backgroundColor="surfaceCard"`; no hardcoded dimensions; `intensity` prop works; `ContentClamp` exists and is exported from primitives barrel; home screen and gallery primitives section wrap content in `<ContentClamp>`; verifies content max-width clamp at 480pt centered; primitives barrel exists; gallery section is a separate component (fleet coordination).

---

## S5 — Companion SVGs: Pip, Mochi, Violet, Sunny, Minty *(Wave 2 — parallel with S4)*

> **Goal:** Deliver five `react-native-svg` companion components with distinct palettes wired through the Restyle theme. Gallery screen shows all five.
>
> **Reads:** `spec.md` F-5 US-02, `intent.md` §SVG Companion Architecture, `src/theme/palettes.ts` (from S2), `architecture.md` §3 Mobile theming row (react-native-svg), `plan.md` §S5.
>
> ⚠️ **Fleet coordination:** S5 owns `GalleryCompanionsSection`. Do NOT directly expand the gallery `ScrollView` body — extract the section into its own component and import it into `gallery.tsx`. Whichever of S4/S5 merges second assembles both sections into `gallery.tsx`.

---

**[S5.1] [test] P1 [P]** Pre-write companion render tests. Write `src/components/companions/__tests__/companions.spec.tsx`:
- For each of 5 companions: `render(<ThemeProvider theme={theme}><XxxSvg size={120} /></ThemeProvider>)` — not null.
- For each of 5 companions: `render(<ThemeProvider theme={theme}><XxxSvg size={60} /></ThemeProvider>)` — not null.
- `PipPalette.primary` is a non-empty string (palette export sanity check).
- `MochiPalette.soft`, `VioletPalette.glow`, `SunnyPalette.primary`, `MintyPalette.glow` — non-empty strings.

**[S5.2] [impl] P1 [P]** Create `apps/mobile/src/components/companions/Pip.tsx`:
- Default export `PipSvg({ size = 120, style })`.
- Named export `PipPalette = companionPalettes.pip` (re-exported alias from `palettes.ts`).
- Reads palette via `const { primary, soft, glow } = companionPalettes.pip` (NOT via `useTheme().colors` — companion colors are flat Restyle entries; use the `companionPalettes` constant directly).
- Inline `react-native-svg` JSX — geometrically distinct shape (e.g., round face + tiny pip accent). Pure (no animation, no state).

**[S5.3] [impl] P1 [P]** Create `apps/mobile/src/components/companions/Mochi.tsx`:
- Default export `MochiSvg` + named export `MochiPalette = companionPalettes.mochi`. Reads `const { primary, soft, glow } = companionPalettes.mochi`. Distinct shape (soft rounded mochi blob).

**[S5.4] [impl] P1 [P]** Create `apps/mobile/src/components/companions/Violet.tsx`:
- Default export `VioletSvg` + named export `VioletPalette = companionPalettes.violet`. Reads `const { primary, soft, glow } = companionPalettes.violet`. Distinct shape (star/flower crown motif).

**[S5.5] [impl] P1 [P]** Create `apps/mobile/src/components/companions/Sunny.tsx`:
- Default export `SunnySvg` + named export `SunnyPalette = companionPalettes.sunny`. Reads `const { primary, soft, glow } = companionPalettes.sunny`. Distinct shape (sun with rays).

**[S5.6] [impl] P1 [P]** Create `apps/mobile/src/components/companions/Minty.tsx`:
- Default export `MintySvg` + named export `MintyPalette = companionPalettes.minty`. Reads `const { primary, soft, glow } = companionPalettes.minty`. Distinct shape (leaf/mint sprig silhouette).

**[S5.7] [impl] P1 [P]** Create `apps/mobile/src/components/companions/index.ts` — barrel re-exporting `PipSvg`, `MochiSvg`, `VioletSvg`, `SunnySvg`, `MintySvg`, `PipPalette`, `MochiPalette`, `VioletPalette`, `SunnyPalette`, `MintyPalette`.

**[S5.8] [impl] P2 [P]** Create `apps/mobile/src/components/GalleryCompanionsSection.tsx` — renders all 5 companions at `size={120}` and `size={60}` side-by-side in a row, plus activity tint pill badges (`activityStory`…`activitySleep`) as styled `<View>` pills. Wrap section content in `<ContentClamp>` (NF-5 maxWidth: 480pt clamp). Import into `apps/mobile/app/(root)/gallery.tsx` (whichever PR merges second after S4 assembles the sections).

**[S5.9] [chore] P1 [P]** Run `pnpm --filter imaginary-friend-mobile typecheck` — must exit 0. Manual verify on simulator/emulator: gallery shows 5 companions with visually distinct primary fill colours matching each theme palette.

**[S5.10] [review] P1 [P]** Spec-review + code-review for S5. Verify: all five companions have distinct shapes and palette fills; `companionPalettes[name]` used (not `useTheme().colors.companionXxx` — the flat Restyle colors are for surface/activity/accent lookups, not for SVG render); each file has both default and named palette export (aliasing `companionPalettes.xxx`); barrel covers all 10 exports; gallery companion section renders correctly at both sizes; activity pill badges render all 5 tints; gallery companions section wrapped in `<ContentClamp>` (verifies content max-width clamp at 480pt centered).

---

## S6 — FloatingCompanion + useIdleFloat Worklet

> **Goal:** Wire Reanimated 4's UI-thread worklet to PipSvg on the home screen. Prove OQ-09. Implement reduced-motion fallback per architecture §7. This slice depends on S4 (for FrostedCard on home) and S5 (for PipSvg payload).
>
> **Reads:** `spec.md` F-7 NF-2 NF-4, `intent.md` §Reanimated v4 Wiring §`useIdleFloat` Hook Contract, Reviewer Findings [medium/low] for S6, `architecture.md` §7 (accessibility — reduced-motion, Dynamic Type), OQ-09, `plan.md` §S6.

---

**[S6.1] [test] P1** Pre-write FloatingCompanion worklet smoke test (CT-3 test 4). Write to `src/components/__tests__/FloatingCompanion.spec.tsx`:
- `render(<ThemeProvider theme={theme}><FloatingCompanion><PipSvg size={120} /></FloatingCompanion></ThemeProvider>)` — must not throw (validates Reanimated 4 API under mock; uses `children` form per spec CT-3 test 4).
- `expect(result).not.toBeNull()`.
Note: requires `jestSetup.ts` + `jest.config.js` (from S7). The test file is pre-written here; the Jest harness is wired in S7.

**[S6.2] [impl] P1** Create `apps/mobile/src/hooks/useIdleFloat.ts` — Reanimated 4 idle-float hook using the **two-effect pattern** (Reviewer Finding [low] "async race"):
- Effect 1: `AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion)` + initial `AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion)`.
- Effect 2: deps `[reduceMotion, amplitude, durationMs]` — computes `effectiveAmplitude` (8 pt normal / 4 pt reduced; NEVER 0 per arch §7) and `effectiveDuration` (durationMs normal / durationMs×2 reduced); sets `translateY.value = withRepeat(withSequence(withTiming(-eff, …), withTiming(+eff, …)), -1, true)`.
- Returns `AnimatedStyle<ViewStyle>` (imported from `react-native-reanimated`; NOT `AnimatedStyleProp` which does not exist in Reanimated 4.1.7).
- Uses Reanimated 4 stable API only: `useSharedValue`, `useAnimatedStyle`, `withRepeat`, `withTiming`, `withSequence`. No `cancelAnimation`/`useAnimatedReaction` (v3 patterns).
- NF-4 hook contract comment: "Device-level 60 fps validation is a dev-time gate (Profiler/Flipper before PR-ready), not a CI gate."

**[S6.3] [impl] P1** Create `apps/mobile/src/components/FloatingCompanion.tsx` — wraps companion SVG children in a Reanimated `Animated.View` driven by `useIdleFloat`. File path: `src/components/FloatingCompanion.tsx` (NOT `src/components/primitives/MotionFloat.tsx` — Reviewer Finding [medium] "Component naming/path inconsistency"). Props: `{ children: ReactNode; size?: number; style?: StyleProp<ViewStyle> }` (uses `children` JSX form per outline + spec CT-3 test 4 — NOT `companion: ComponentType`). Calls `useIdleFloat()` with no args (defaults to `motion.floatDuration` + amplitude 8pt). Renders `<Animated.View style={[animatedStyle, style]}>{children}</Animated.View>`.

**[S6.4] [impl] P1** Update `apps/mobile/app/(root)/index.tsx` (final state):
```tsx
<GradientBackground>
  <ContentClamp>
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <FrostedCard>
        <FloatingCompanion>
          <PipSvg size={120} />
        </FloatingCompanion>
      </FrostedCard>
    </View>
  </ContentClamp>
</GradientBackground>
```

**[S6.5] [chore] P1** Run `pnpm --filter imaginary-friend-mobile typecheck` — must exit 0. Manual device/simulator verify: PipSvg floats vertically on home screen. Enable "Reduce Motion" in iOS/Android accessibility settings — confirm amplitude is visibly halved, period visibly longer, companion NOT frozen.

**[S6.6] [review] P1** Spec-review + code-review for S6. Verify: `FloatingCompanion.tsx` at correct path (not `primitives/`); props use `children: ReactNode` (not `companion: ComponentType`); two-effect pattern in `useIdleFloat`; reduced-motion amplitude is halved not zeroed; Reanimated 4 API only (no v3 patterns); return type is `AnimatedStyle<ViewStyle>` (not `AnimatedStyleProp`); `motion.floatDuration` used as default durationMs via `useIdleFloat()` zero-arg call; NF-4 dev-time gate documented in hook comments; home screen renders `<FloatingCompanion><PipSvg size={120} /></FloatingCompanion>` inside `<ContentClamp>`.

---

## S7 — CI, Jest Smoke Harness & Dep-Allowlist Enforcement

> **Goal:** Ship a green, mandatory CI pipeline: typecheck + lint + Jest smoke + dep-allowlist. AP-12 actively enforced. OQ-09 validated under mocked Reanimated. All five CT-3 smoke tests pass.
>
> **Reads:** `spec.md` CT-1 through CT-5, `intent.md` §CI Architecture §AP-12 Enforcement, ALL Reviewer Findings, `architecture.md` §9 AP-12, `plan.md` §S7.

---

**[S7.1] [chore] P1** Add devDependencies to `apps/mobile/package.json`: `jest-expo`, `@testing-library/react-native`, `@types/jest` (Reviewer Finding [medium] "Jest test setup missing devDeps"). Run `pnpm install` from repo root to update lockfile.

**[S7.2] [impl] P1** Create `apps/mobile/jest.config.js` — `preset: 'jest-expo'`; `setupFiles: ['<rootDir>/jestSetup.ts']`; `transformIgnorePatterns` covering `react-native-reanimated`, `react-native-svg`, `@shopify/restyle`, `@expo-google-fonts/*`, and other Expo/RN packages that ship untransformed ESM (use the standard jest-expo extended pattern).

**[S7.3] [impl] P1** Create `apps/mobile/jestSetup.ts` — `import 'react-native-reanimated/mock';` (Reviewer Finding [medium] "Reanimated mock"). Add any other global mocks needed (e.g., `expo-blur` `BlurView` mock if required for test environment).

**[S7.4] [test] P1** Create `apps/mobile/src/__tests__/smoke.test.tsx` (spec CT-3 path — Reviewer Finding [low] "Smoke-test path"). Implement all five CT-3 tests:
1. **Theme token completeness** — imports `{ theme, companionPalettes }` from `../../theme`; asserts flat companion accent keys (`theme.colors.companionPipPrimary`, `companionPipSoft`, `companionPipGlow`, … all 15 entries for 5 companions × 3 tints), `companionPalettes.pip.primary/.soft/.glow` (and likewise for all 5 companions), all five activity tints (`activityStory`…`activitySleep`), `surfaceBase/Card/Strong`, `ink` are defined non-empty strings.
2. **Motion token values** — `motion.floatDuration === 3200`, `motion.rippleDuration === 1600`, `motion.pulseDuration === 2400`.
3. **Companion SVG renders** — for each of 5 companions, wrapped in `ThemeProvider`: `render(...)` not null.
4. **FloatingCompanion worklet smoke test** — `render(<ThemeProvider theme={theme}><FloatingCompanion><PipSvg size={120} /></FloatingCompanion></ThemeProvider>)` does not throw. Scope: "mounts without throw under mocked Reanimated" (device-level v4 validation is dev-time via Profiler).
5. **FrostedCard renders** — `render(<ThemeProvider theme={theme}><FrostedCard><Text variant="body">test</Text></FrostedCard></ThemeProvider>)` not null.

**[S7.5] [impl] P1** Create `apps/mobile/.eslintrc.js` — extends `['expo', 'plugin:@typescript-eslint/recommended', 'plugin:react-hooks/recommended']`. Must NOT suppress rules that mask type errors or missing effect dependencies. `--max-warnings 0` enforced via the `lint` script.

**[S7.6] [impl] P1** Update `apps/mobile/package.json` scripts (replacing stubs from S1):
- `"lint"`: `"eslint . --ext .ts,.tsx --max-warnings 0"`.
- `"test"`: `"jest --passWithNoTests"`.
- `"dep-allowlist"`: `"node scripts/check-dep-allowlist.mjs"`.

**[S7.7] [impl] P1** Create `apps/mobile/scripts/check-dep-allowlist.mjs` — Node ESM script:
- Runs `pnpm list --json --depth Infinity --filter imaginary-friend-mobile --prod` via `child_process.execSync`.
- Flattens the resolved tree to a set of package names.
- Asserts none of the forbidden AP-12 patterns appear (hard rule §7 exact list):
  ```
  mixpanel*   @amplitude/*   amplitude-*   @react-native-firebase/analytics
  firebase    @segment/*     posthog-react-native   posthog-*
  heap-react-native   @heap/react-native-heap   @sentry/react-native
  ```
  (`@sentry/react-native` prohibited entirely at PoC scope — Reviewer Finding [medium] "AP-12 Sentry carve-out".)
- Exits 1 with human-readable offender list if any match; exits 0 if clean.

**[S7.8] [impl] P1** Update root `turbo.json` — fill `dep-allowlist` task body and add package-scoped mobile build override (Reviewer Finding [medium] "Turbo dep-allowlist wiring must be package-scoped"):
```jsonc
"dep-allowlist": { "dependsOn": [], "cache": false, "inputs": ["package.json", "pnpm-lock.yaml"] },
// CRITICAL: package-scoped; do NOT change the global "build" task (breaks gateway + shared-types)
"imaginary-friend-mobile#build": { "dependsOn": ["dep-allowlist", "^build"] }
```

**[S7.9] [impl] P1** Create `.github/workflows/mobile-ci.yml` (`.github/` directory does not exist yet — create it). CI workflow: Node 22, pnpm via Corepack (`pnpm/action-setup@v4` with version 9), `pnpm install --frozen-lockfile`, then:
```
pnpm turbo run typecheck lint test dep-allowlist --filter=imaginary-friend-mobile
```
(No trailing `...`; `dependsOn: ["^build"]` in turbo.json handles upstream shared-types build. Add comment explaining CI filter choice — Reviewer Finding [low] "CI --filter direction".)

**[S7.10] [chore] P1** Run full local CI suite:
- `pnpm --filter imaginary-friend-mobile typecheck` → exit 0.
- `pnpm --filter imaginary-friend-mobile lint` → exit 0, 0 warnings.
- `pnpm --filter imaginary-friend-mobile test` → exit 0, 5 tests passing.
- `pnpm --filter imaginary-friend-mobile dep-allowlist` → exit 0 on clean tree.
- Inject `"mixpanel-react-native": "*"` into `apps/mobile/package.json` deps → run `dep-allowlist` → must exit 1 naming the offender. Revert immediately.
- Validate `.github/workflows/mobile-ci.yml` is syntactically valid YAML (use `npx js-yaml` parse check or GitHub Actions syntax validator).

**[S7.11] [review] P1** Spec-review + code-review for S7. Verify: all 5 CT-3 smoke tests pass; `jestSetup.ts` imports `react-native-reanimated/mock`; `jest.config.js` has correct `transformIgnorePatterns`; `@sentry/react-native` in forbidden list (not carve-out); `imaginary-friend-mobile#build` in turbo.json (not global `build`); CI uses Node 22 + pnpm Corepack + `--frozen-lockfile`; dep-allowlist injection test exits 1; `smoke.test.tsx` at `src/__tests__/` path; test 1 asserts flat companion accent keys + `companionPalettes` entries; test 4 uses `<FloatingCompanion>` children form.

---

## Task Summary

| Slice | Tasks | P1 | P2 | P3 | [P] |
|-------|-------|----|----|----|----|
| S1 | 7 | 7 | 0 | 0 | 0 |
| S2 | 6 | 6 | 0 | 0 | 0 |
| S3 | 7 | 7 | 0 | 0 | 0 |
| S4 | 9 | 7 | 2 | 0 | 9 |
| S5 | 10 | 9 | 1 | 0 | 10 |
| S6 | 6 | 6 | 0 | 0 | 0 |
| S7 | 11 | 11 | 0 | 0 | 0 |
| **Total** | **56** | **53** | **3** | **0** | **19** |

**Parallelizable slices:** S4 ‖ S5 (Wave 2). All tasks in S4 and S5 carry `[P]`.  
**Fleet file conflict risk:** `apps/mobile/app/(root)/gallery.tsx` — mitigated by GalleryPrimitivesSection / GalleryCompanionsSection component split.
