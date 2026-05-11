# Feature 002 · Mobile Foundation & Design System — Specification

**Feature ID:** 002-mobile-foundation-and-design-system  
**Project:** 003-imaginary-friend  
**Phase:** 4 — Feature implementation  
**Status:** Clarified — ready for Research  
**Authored by:** crispy-clarify (autopilot)  
**Date:** 2026-05-10  
**Touch zone:** `apps/mobile/**` + repo-root pnpm/Turborepo config for the mobile package only.

---

## Overview

Feature 002 ships the **walking-skeleton client** for Imaginary Friend: every structural piece a future feature needs to plug into, but none of the runtime behaviour those features add. Concretely, this feature establishes the `@shopify/restyle` theme and design-token vocabulary, loads the Nunito typeface at five weights, renders the multi-stop gradient background and frosted-glass card primitive, delivers five companion SVG components (Pip, Mochi, Violet, Sunny, Minty), wires `expo-router` into a two-screen skeleton (home + design-system gallery), and proves Reanimated 4's worklet runtime works by running an idle-float animation on one companion as a smoke test. It also installs the CI baseline — Turborepo affected-graph, `typecheck` / `lint` / `test` pnpm scripts, Jest smoke-test harness, and the AP-12 dep-allowlist guard — so every subsequent feature lands into a green pipeline from day one.

This feature is the first deliverable inside `apps/mobile` and therefore also closes scaffold finding **F-1** (SDK 54 / Reanimated 4 drift) by intentionally targeting SDK 54 / Reanimated 4.1.7 and validating the v4 worklet API via the idle-float smoke test (architecture OQ-09).

Feature 002 is a **prerequisite for every other mobile feature** (companion picker 006, voice loop 007/008, animation-cue runtime 009, activity modes 010–012). Nothing in those features can ship without the design-system primitives, the companion SVGs, or the Turborepo/CI harness that this feature establishes.

---

## User Stories

### US-01 (TH-08 slice) — Cross-platform design system shell

> As the **demo facilitator** handing an iOS or Android device to a 4–10-year-old child, I want to see the Imaginary Friend visual identity — Nunito text, the soft gradient background, frosted-glass cards, pill buttons, and at least one companion character — rendered correctly on both platforms so that the product feels coherent and safe before any voice interaction begins.

**Scope for this feature:** The design system renders in a static gallery screen. The companion floats gently (idle worklet). No voice, no picker, no activity, no real network call. The facilitator gains confidence that the visual shell is correct.

### US-02 (TH-01 slice) — Companion identity foundations

> As a **child user**, I want to see the five companion characters (Pip, Mochi, Violet, Sunny, Minty) rendered distinctly with their own colours and shapes so I can tell them apart before I choose one.

**Scope for this feature:** All five companion SVG components exist and render their base form with their own palette mapping. Companion selection UX (picking, naming) is deferred to feature 006.

---

## Functional Requirements

### Theme & Design Tokens

**F-1 — Restyle theme definition**  
A single `theme.ts` module at `apps/mobile/src/theme/theme.ts` exports a Restyle `Theme` object and a `darkTheme` variant. The theme MUST define all of the following token namespaces:

- **Companion palette tokens** — one colour set per companion, referenced as `colors.companionPip`, `colors.companionMochi`, `colors.companionViolet`, `colors.companionSunny`, `colors.companionMinty`; each companion has a minimum of a `primary` tint, a `soft` (lightened) tint, and a `glow` (used for aura rings).
- **Activity tint tokens** — `colors.activityStory`, `colors.activityMath`, `colors.activityArt`, `colors.activityExplore`, `colors.activitySleep` — matching the design system's activity colour palette.
- **Surface tokens** — `colors.surfaceBase` (the background behind the gradient), `colors.surfaceCard` (the frosted-glass fill at 18 % opacity), `colors.surfaceStrong` (for contrast-critical overlays), `colors.ink` (primary text), `colors.inkSubtle` (secondary text).
- **Spacing scale** — named steps `spacing.xs` / `sm` / `md` / `lg` / `xl` / `xxl` mapped to the design-system pt values.
- **Border-radius tokens** — `borderRadii.pill` (rounded button), `borderRadii.card` (frosted-glass card corner), `borderRadii.companion` (avatar crop).
- **Motion timing tokens** — `motion.floatDuration` = `3200` ms, `motion.rippleDuration` = `1600` ms, `motion.pulseDuration` = `2400` ms. These are plain numeric constants co-located in theme; they are not Restyle variants but sit in the same file for co-location. (See Open Questions Resolved §3 for the decision on these defaults.)

`ThemeProvider` from `@shopify/restyle` MUST wrap the root `_layout.tsx` so all screens inherit tokens without prop-drilling.

**F-2 — Nunito font loading**  
The five Nunito weights (400 Regular, 600 SemiBold, 700 Bold, 800 ExtraBold, 900 Black) MUST be loaded **once** at the app root via `useFonts` from `@expo-google-fonts/nunito`. The app MUST NOT render any child screen until `fontsLoaded === true` (use a loading guard in `_layout.tsx`). The `Text` component exported from `src/components/Text.tsx` MUST map Restyle `variant` props to the corresponding Nunito weight and size combinations; the mapping must cover at minimum: `heading1` (900/32), `heading2` (800/24), `heading3` (700/20), `body` (400/16), `bodyBold` (600/16), `caption` (400/12).

### Background & Surface Primitives

**F-3 — Multi-stop gradient background**  
A `GradientBackground` component at `src/components/GradientBackground.tsx` wraps `expo-linear-gradient` with the design-system's default soft multi-stop gradient (minimum 3 colour stops; exact hex values come from `docs/Imaginary-friend-child-design/colors_and_type.css`). The component accepts an optional `activityTint` prop (`keyof Theme['colors']`) that blends an activity-specific colour into the gradient stops. `GradientBackground` MUST fill the safe-area inset boundaries (use `react-native-safe-area-context`'s `SafeAreaView` or equivalent).

**F-4 — Frosted-glass card primitive**  
A `FrostedCard` component at `src/components/FrostedCard.tsx` wraps `expo-blur` (`BlurView`, `intensity` 60–80, `tint` `'light'`) inside a `Restyle Box` with `borderRadius: 'card'` and `backgroundColor: 'surfaceCard'`. It accepts `children`, `style`, and an optional `intensity` prop (defaults to 70). It MUST NOT hardcode any dimension — size is caller-driven. `FrostedCard` MUST render correctly on both iOS (native blur) and Android (software-fallback blur via `expo-blur`'s Android implementation).

### Companion SVG Components

**F-5 — Five companion SVG components**  
Five components at `src/components/companions/`:

| Component | File | Companion | Palette mapping |
|-----------|------|-----------|-----------------|
| `PipSvg` | `Pip.tsx` | Pip | `colors.companionPip.*` |
| `MochiSvg` | `Mochi.tsx` | Mochi | `colors.companionMochi.*` |
| `VioletSvg` | `Violet.tsx` | Violet | `colors.companionViolet.*` |
| `SunnySvg` | `Sunny.tsx` | Sunny | `colors.companionSunny.*` |
| `MintySvg` | `Minty.tsx` | Minty | `colors.companionMinty.*` |

Each component:
- Is implemented via `react-native-svg` (`Svg`, `Path`, `Circle`, `G`, `Defs`, `LinearGradient`, etc. — whatever the design requires).
- Accepts `size: number` (default 120) and `style?: StyleProp<ViewStyle>`.
- Reads palette colours from the Restyle theme via `useTheme()` rather than hardcoding hex strings, so dark-theme variants apply automatically.
- Is pure (no animation, no state) — animation is added by the worklet wrapper (F-7) or by feature 009.
- Exports a default-export SVG component AND a named `<CompanionName>Palette` constant that maps `primary`, `soft`, and `glow` to the hex values used at design-time (for use in the theme token initialisation).

A barrel at `src/components/companions/index.ts` re-exports all five.

### Routing Skeleton

**F-6 — expo-router two-screen skeleton**  
The `apps/mobile` app MUST use the `expo-router` file-router convention (SDK 54 / expo-router 6 conventions). The minimum screen set:

| Route | File | Purpose |
|-------|------|---------|
| `/` (home) | `app/(root)/index.tsx` | Shows `GradientBackground` + one `FrostedCard` centred + the idle-float companion smoke-test (F-7). Static stub. |
| `/gallery` (design-system gallery) | `app/(root)/gallery.tsx` | Renders all five companion SVGs, all surface tokens as swatches, all Nunito variants, the `FrostedCard` primitive, and all activity tints as pill badges. Used for manual visual QA and CI screenshot diffing (Post-MVP). |

Root layout (`app/_layout.tsx`) is responsible for: font loading guard (F-2), `ThemeProvider` wrap (F-1), `SafeAreaProvider`, and `GestureHandlerRootView` (required by `react-native-gesture-handler`).

### Idle-Float Worklet Smoke Test

**F-7 — Reanimated 4 idle-float worklet on one companion**  
A `FloatingCompanion` component at `src/components/FloatingCompanion.tsx` wraps any companion SVG in a Reanimated 4 animation that continuously floats it vertically with a sinusoidal envelope (amplitude ≈ 8 pt, period = `theme.motion.floatDuration` = 3200 ms). Implementation requirements:

- Uses Reanimated 4's `useSharedValue`, `useAnimatedStyle`, `withRepeat`, and `withTiming` (or `withSequence` + `withTiming`) — NOT the Reanimated 3 `cancelAnimation` / `useAnimatedReaction` patterns that changed in v4. This is the deliberate OQ-09 validation.
- The worklet must run on the UI thread (no JS-thread animation fallback).
- Implements the **reduced-motion fallback** (architecture §7): when `AccessibilityInfo.isReduceMotionEnabled()` returns `true`, the amplitude is halved (≈ 4 pt) and the period doubled (6400 ms) — the companion is still visibly alive but less active. The animation is NEVER fully stopped (by design — architecture §7).
- The `rippleDuration` (1600 ms) and `pulseDuration` (2400 ms) tokens are declared in the theme (F-1) but are NOT wired to any animation in this feature; they are placeholders for feature 009.
- The home screen (`/`) instantiates `<FloatingCompanion>` with `<PipSvg>` (arbitrary choice for the smoke test — any companion would work).

---

## Non-Functional Requirements

### Accessibility

**NF-1 — WCAG 2.2 AA colour contrast**  
All text-on-background and text-on-card combinations defined by the Restyle theme MUST meet WCAG 2.2 Level AA contrast (≥ 4.5:1 for body text, ≥ 3:1 for large text ≥ 18 pt / 14 pt bold). This applies to:
- `colors.ink` on `colors.surfaceCard` (frosted-glass reading surface).
- `colors.ink` on each companion `primary` tint (companion name labels in gallery).
- `colors.ink` on each activity tint (activity pill badges in gallery).
Contrast ratios MUST be verified by the implementer and documented as inline comments on the theme token definitions. CI tooling with `axe-react-native` is a Post-MVP CI enhancement; for this feature, documentation + manual spot-check is acceptable.

**NF-2 — Reduced-motion fallback**  
As specified in F-7: amplitude halved, period doubled. Implemented via `AccessibilityInfo.isReduceMotionEnabled()`. The companion is never frozen; it retains visible motion at all times (architecture §7 explicit design intent).

**NF-3 — Dynamic Type support**  
Nunito text MUST respect the OS font-scale setting. The `Text` component (F-2) MUST NOT set `allowFontScaling={false}`. Nunito scales up to 1.5× the baseline size before truncation rules engage (consistent with architecture §7 "Dynamic Type: Nunito text scales with the OS font-scale up to 1.5x"). Use `maxFontSizeMultiplier={1.5}` on the `Text` component's underlying `RNText`.

### Performance

**NF-4 — 60 fps idle motion**  
The `FloatingCompanion` idle worklet (F-7) MUST sustain 60 fps on a mid-tier iOS device (iPhone 11 class) and a mid-tier Android device (Pixel 4a class or equivalent). The implementer MUST verify this with the React Native DevTools Profiler or Flipper during development. The CI smoke test validates the worklet executes without throwing; runtime perf is a development-time gate, not a CI gate at this feature scope.

### Tablet Posture

**NF-5 — Scaled-up phone layout (v1)**  
For this feature and until a later explicit tablet UX pass, tablet form factors receive the **same phone layout scaled up** with two mitigations:
- `SafeAreaView` handles all notch / home-bar insets.
- A `maxWidth: 480` content-width clamp is applied to the root scroll container so content never stretches to the full 1024-pt iPad width. Content is horizontally centred within the clamp.

No two-pane layout. No distinct tablet navigation. This is a deliberate deferral — see Open Questions Resolved §1.

---

## CI / Tooling Requirements

### Turborepo

**CT-1 — Turborepo affected-graph coverage**  
The root `turbo.json` `pipeline` already declares `build`, `dev`, `lint`, `test`, and `typecheck` tasks (per scaffold-report). This feature verifies and, if necessary, extends the `inputs` and `outputs` config for `apps/mobile` so Turborepo's affected-graph correctly caches and re-runs on changes within `apps/mobile/**`. No changes outside `apps/mobile` or root config files.

### pnpm Scripts

**CT-2 — pnpm scripts on `imaginary-friend-mobile`**  
`apps/mobile/package.json` MUST expose the following scripts:

| Script | Command | Notes |
|--------|---------|-------|
| `typecheck` | `tsc --noEmit` | Already exists from scaffold. Validate it passes with the new source. |
| `lint` | `eslint . --ext .ts,.tsx --max-warnings 0` | New. ESLint config required (CT-4). |
| `test` | `jest --passWithNoTests` | New. Jest config required (CT-3). |

### Jest Smoke Test

**CT-3 — Jest configuration and component smoke tests**  
`jest.config.js` (or `jest.config.ts`) at `apps/mobile/` MUST be configured with `jest-expo` preset. A smoke-test suite at `src/__tests__/smoke.test.tsx` MUST contain the following tests:

1. **Theme token completeness** — imports the theme, asserts that `colors.companionPip`, `colors.companionMochi`, `colors.companionViolet`, `colors.companionSunny`, `colors.companionMinty`, all five activity tint keys, all three surface keys (`surfaceBase`, `surfaceCard`, `surfaceStrong`), and `colors.ink` are defined and are non-empty strings.
2. **Motion token values** — asserts `motion.floatDuration === 3200`, `motion.rippleDuration === 1600`, `motion.pulseDuration === 2400`.
3. **Companion SVG renders** — for each of the five companion SVG components, renders with `size={120}` via `@testing-library/react-native`'s `render()` and asserts the output is not null (a pure render guard — does not inspect SVG internals).
4. **FloatingCompanion worklet smoke test** — renders `<FloatingCompanion>` wrapping `<PipSvg size={120} />` inside a `ThemeProvider` and asserts the component mounts without throwing. This is the OQ-09 validation: if Reanimated 4's worklet API has broken, this test will throw at mount time.
5. **FrostedCard renders** — renders `<FrostedCard>` with a child `<Text variant="body">test</Text>` and asserts it is not null.

All tests MUST pass with `pnpm test` inside `apps/mobile`.

### ESLint

**CT-4 — ESLint configuration**  
`apps/mobile/.eslintrc.js` (or `.eslintrc.json`) MUST be present and extend at minimum:
- `expo` (Expo's default config) — provides React Native rules.
- `plugin:@typescript-eslint/recommended`.
- `plugin:react-hooks/recommended`.

`--max-warnings 0` is enforced (CT-2 script). The config MUST NOT suppress any rules that would mask type errors or missing dependencies in effect hooks.

### Dep-Allowlist Guard (AP-12 Enforcement)

**CT-5 — Analytics SDK dep-allowlist check**  
A new Turborepo task `dep-allowlist` MUST be added to `turbo.json` and run as part of the `build` pipeline for `apps/mobile`. The task runs a Node.js or pnpm script (`apps/mobile/scripts/check-dep-allowlist.mjs` or equivalent) that:

1. Reads the full transitive dependency tree of `apps/mobile` via `pnpm list --json --depth Infinity --filter imaginary-friend-mobile` (or equivalent).
2. Asserts that **none** of the following package names appear as a direct or transitive runtime dependency (devDependencies excluded):
   - `mixpanel-react-native`
   - `@amplitude/analytics-react-native`
   - `@amplitude/react-native`
   - `firebase` (when it resolves `@firebase/analytics`)
   - `@segment/analytics-react-native`
   - `posthog-react-native`
   - `@heap/react-native-heap`
   - `@sentry/react-native` **when** its `integrations` include analytics-mode (note: Sentry error capture is permitted; only analytics event capture via Sentry's `BrowserTracing` / `Replay` integrations is forbidden)
3. Exits with code 1 and a human-readable error message listing the offending packages if any are found.
4. Exits with code 0 if the dep tree is clean.

The `build` pipeline in `turbo.json` MUST list `dep-allowlist` as a dependency of the mobile `build` task (`"dependsOn": ["dep-allowlist", "^build"]`) so a dirty allowlist **fails the build before EAS is invoked**.

This implements architecture §9 AP-12: "zero third-party analytics SDKs in the dependency graph (CI dep-allowlist enforces)."

---

## Out of Scope

The following items are explicitly excluded from feature 002. They are owned by the indicated future features or are Post-MVP:

| Item | Owner |
|------|-------|
| Voice mic capture, STT, TTS, voice-aura UI | Feature 007 (gateway streaming) + Feature 008 (mobile voice client) |
| Captions overlay component (`transcript chips overlaid on voice-aura screen`) | **Feature 007/008 — voice loop.** Captions are tightly coupled to the TTS output stream and must live beside the voice loop, not the design system. See Open Questions Resolved §3. |
| Companion picker UX (scroll, select, name a companion) | Feature 006 |
| Activity-mode switching logic (story / math / art / explore / sleep) | Feature 010 |
| Memory read/write (SQLite `expo-sqlite`, `MemoryRecord`, `MemorySnippet`) | Feature 005 |
| Gateway integration (any live `POST /v1/turn` call, SSE parsing) | Feature 008 |
| Real network calls of any kind | Feature 008 |
| `AnimationCue` dispatcher wired to Reanimated runtime | Feature 009 |
| `rippleDuration` and `pulseDuration` worklets wired to all companions | Feature 009 |
| `axe-react-native` CI integration for automated contrast checks | Post-MVP / Feature 009 |
| EAS Build configuration and TestFlight/Play Internal distribution | CI feature / Feature 008 |
| Dark-mode theme switching UI | Post-MVP |
| Web rendering (React Native Web) | Post-MVP (architecture §3 A-11) |

---

## Open Questions Resolved

### OQR-1 — Tablet layout strategy (vision Q-07)

**Decision: Scaled-up phone layout with safe-area + max-content-width clamp (v1). No two-pane layout in this feature.**

**Rationale:** The product is a voice-first companion app targeting 4–10-year-olds. The interaction model (full-screen companion + gradient + voice aura) is inherently one-pane and portrait-biased. A two-pane layout adds significant design and engineering scope with no user-story backing at this phase. The `maxWidth: 480` clamp prevents content from stretching uncomfortably on iPad without requiring a separate layout tree. The safe-area boundaries handle notch/home-bar variants across all iPads and Android tablets. This decision is intentionally scoped to MVP; the right time to revisit a dedicated tablet layout is when the companion picker UX (feature 006) and activity modes (feature 010) are fully specified — at that point the information architecture may justify a two-pane treatment. The tablet layout strategy is flagged as a **design-phase Q** for whatever feature first adds a multi-step navigation flow.

### OQR-2 — Reanimated 4 idle-motion token defaults

**Decision: `floatDuration` = 3200 ms, `rippleDuration` = 1600 ms, `pulseDuration` = 2400 ms. These are declared as theme constants (F-1). Only `floatDuration` is wired to an animation worklet in this feature (F-7). `rippleDuration` and `pulseDuration` are reserved for feature 009.**

**Rationale:** The 3.2 s float period is slow enough to read as "breathing and alive" without triggering vestibular discomfort; the 1.6 s ripple and 2.4 s pulse are ratios (float ÷ 2, float × 0.75) that produce visually harmonious overlapping cycles when multiple animations run concurrently. These are initial defaults — the design-system gallery screen (F-6, `/gallery`) provides a visual reference for the demo facilitator to judge whether the timing feels "alive" on-device before feature 009 wires all three to companions. If on-device testing reveals the 3.2 s float feels sluggish, the implementer MUST update the token in `theme.ts` and adjust the acceptance criteria accordingly before merging.

### OQR-3 — Captions overlay component scope

**Decision: Captions overlay does NOT belong in this feature. It belongs in the voice-loop feature (007/008).**

**Rationale:** The captions overlay is defined in architecture §7 as "transcript chips overlaid on the voice-aura screen." It is structurally coupled to the TTS output stream (it renders streamed transcript tokens as they arrive) and to the voice-aura visual component (it is positioned relative to the aura ring). Neither the TTS stream nor the voice-aura component exists in this feature. Building an orphaned captions component with no data source or positioning context would produce dead code that needs to be refactored the moment feature 008 ships. The correct boundary is: feature 002 delivers the `FrostedCard` and `Text` primitives that the captions overlay will be built from; feature 007/008 assembles them into the captions overlay with real data. This is explicitly locked: **no `CaptionsOverlay` component in feature 002**.

---

## Acceptance Criteria

### Theme & Tokens
- [ ] `apps/mobile/src/theme/theme.ts` exports a `Theme` type-compatible with `@shopify/restyle`'s `BaseTheme`.
- [ ] `theme.colors` contains all five companion palette groups (`companionPip`, `companionMochi`, `companionViolet`, `companionSunny`, `companionMinty`), each with `primary`, `soft`, and `glow` keys.
- [ ] `theme.colors` contains all five activity tint keys (`activityStory`, `activityMath`, `activityArt`, `activityExplore`, `activitySleep`).
- [ ] `theme.colors` contains `surfaceBase`, `surfaceCard`, `surfaceStrong`, `ink`, `inkSubtle`.
- [ ] `motion.floatDuration === 3200`, `motion.rippleDuration === 1600`, `motion.pulseDuration === 2400`.
- [ ] Jest smoke test (CT-3 test 1 + 2) passes with `pnpm test`.

### Fonts
- [ ] App renders Nunito (not system sans-serif) on both iOS and Android in the design-system gallery screen.
- [ ] All six Restyle `Text` variants (`heading1`–`caption`) render at their specified weight × size on the gallery screen.
- [ ] No child screen renders before `fontsLoaded === true` (verified by inserting an artificial 500 ms delay and observing the loading guard).

### Gradient & Card
- [ ] `GradientBackground` renders the multi-stop gradient covering the full safe-area on both iOS and Android.
- [ ] `GradientBackground` accepts `activityTint` and visibly shifts gradient colour when passed `activityStory` vs. `activityMath`.
- [ ] `FrostedCard` renders a visibly frosted surface on iOS (native `BlurView`) and a software-fallback blur on Android.

### Companion SVGs
- [ ] All five companion SVG components render without error on both platforms at `size={120}` and `size={240}`.
- [ ] Each companion's primary fill colour matches its theme palette token (verified by visual inspection on the gallery screen).
- [ ] Jest smoke test (CT-3 test 3) passes for all five companions.

### Routing
- [ ] `pnpm start` launches the app and renders the home screen (`/`) without error.
- [ ] Navigating to `/gallery` renders all five companions, all surface swatches, all Nunito variants, and all activity tint badges.
- [ ] Both screens are reachable via `expo-router`'s default tab/link mechanism (or direct `router.push('/gallery')` from home).

### Idle-Float Worklet
- [ ] `FloatingCompanion` wrapping `PipSvg` renders on the home screen and visibly floats with the sinusoidal envelope.
- [ ] The animation runs on the UI thread (verified by running with JS thread bridging disabled in dev mode — no dropped frames on the float animation when the JS thread is deliberately busy).
- [ ] When the device accessibility setting "Reduce Motion" is enabled, the float amplitude is halved and the period doubled; the companion is NOT frozen.
- [ ] Jest smoke test (CT-3 test 4 — OQ-09 validation) passes without throwing.

### CI / Tooling
- [ ] `pnpm -F imaginary-friend-mobile typecheck` exits 0 with no type errors.
- [ ] `pnpm -F imaginary-friend-mobile lint` exits 0 with no warnings.
- [ ] `pnpm -F imaginary-friend-mobile test` exits 0 with all five smoke tests passing.
- [ ] `turbo run dep-allowlist --filter=imaginary-friend-mobile` exits 0 on the clean dependency tree.
- [ ] Adding `mixpanel-react-native` as a dev dep (test-only, then revert) causes `turbo run dep-allowlist` to exit 1 with a message naming the offending package. *(Manual verification; revert immediately.)*
- [ ] `turbo run build --filter=imaginary-friend-mobile` fails (non-zero exit) when `dep-allowlist` exits non-zero — confirmed by the `dependsOn` wiring in `turbo.json`.
- [ ] `turbo run typecheck --affected` correctly detects `apps/mobile` as affected after any file change within `apps/mobile/**`.

### Tablet Posture
- [ ] Running on iPad Simulator (or Android tablet emulator): content is horizontally centred, max width ≤ 480 pt, and no content spills outside safe-area bounds.

---

## Risks

### R-1 — Reanimated v4 worklet API drift (closes OQ-09)

**Severity:** Medium  
**Description:** Scaffold finding F-1 documents that the repository landed Reanimated 4.1.7 (SDK 54-aligned) rather than the §3 informative v3 pin. Reanimated 4 ships a new worklet runtime with breaking changes: `useAnimatedStyle` composition rules changed, `cancelAnimation` is no longer the primary teardown primitive, and some layout-animation APIs moved. If the implementer writes the idle-float worklet (F-7) against v3 mental models (e.g., using deprecated `runOnJS` patterns for trivial UI-thread work, or using v3-only `withSpring` overloads), the smoke test will fail or the animation will silently fall back to the JS thread.  
**Mitigation:** F-7 specifies the v4-canonical primitives (`useSharedValue`, `useAnimatedStyle`, `withRepeat`, `withTiming`). The Research phase must confirm the exact v4.1.7 API surface and highlight any API that changed between v3.16 (§3 informative pin) and v4.1.7. The CI smoke test (CT-3 test 4) provides a regression gate.

### R-2 — Tablet posture deferral (vision Q-07)

**Severity:** Low  
**Description:** OQR-1 defers a proper tablet layout to a later feature. If the `maxWidth: 480` clamp proves visually wrong for the companion-picker UX (feature 006) or the voice-aura screen (feature 008), those features will need to override or remove the clamp. The risk is that the phone-first layout establishes visual conventions that are expensive to re-break later.  
**Mitigation:** The `maxWidth` clamp is applied at a single layout wrapper, not distributed across components. Feature 006 and 008 implementers are explicitly flagged (via this spec's out-of-scope table and OQR-1) to re-evaluate the clamp. The clamp value (480) is a named constant in a single file, not a magic number.

### R-3 — pnpm + Expo SDK 54 + Metro config compatibility

**Severity:** Low–Medium  
**Description:** pnpm's symlink-based `node_modules` layout is not the default Expo Metro resolver assumption (Metro expects a flat `node_modules`). SDK 54 improved pnpm compatibility but edge cases exist — particularly with `react-native-svg` (which has native code) and `@expo-google-fonts/nunito` (which uses asset references). The scaffold already ran a clean `pnpm install` (scaffold-report), so the baseline works. But any new pnpm dep added during implementation may re-introduce Metro resolution warnings or font-asset `require()` failures.  
**Mitigation:** Use `npx expo install` for any Expo-family additions (not bare `pnpm add`). Keep a `metro.config.js` at `apps/mobile/` that explicitly enables `resolver.unstable_enablePackageExports` if needed. The Research phase should confirm whether SDK 54's Metro ships with pnpm support enabled by default.

### R-4 — Font-loading race on Android cold start

**Severity:** Low  
**Description:** `@expo-google-fonts/nunito` bundles font assets into the native binary but on Android cold starts the asset loader occasionally returns `false` for `fontsLoaded` after what should be sufficient time, causing a brief flash of the system font. The loading guard (F-2) prevents screen renders until `fontsLoaded === true`, but if the guard holds too long the facilitator sees a blank screen.  
**Mitigation:** Implement the loading guard with a `SplashScreen.preventAutoHideAsync()` + `SplashScreen.hideAsync()` pattern (Expo's recommended approach) so the native splash screen holds rather than showing a blank React view. This is standard Expo practice and should not require extra investigation.
