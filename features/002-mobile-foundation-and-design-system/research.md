# Research: 002 Mobile Foundation and Design System

## Scope & Method

Blind analysis of the existing `apps/mobile` scaffold and monorepo-level tooling affecting mobile builds. The analysis is intentionally forward-blind: no feature spec, vision, architecture, or feature-map documents were consulted. Findings describe only what currently exists on disk.

**Files read:**
- `apps/mobile/package.json`, `app.json`, `tsconfig.json`, `App.tsx`, `index.ts`, `.gitignore`
- `apps/mobile/assets/` (directory listing only)
- `pnpm-workspace.yaml`, `turbo.json`, root `package.json`
- `packages/shared-types/package.json`, `src/index.ts`, `tsconfig.json`
- Root directory listing for tsconfig, eslint, and CI artifacts

**Files not found / confirmed absent:**
- Root `tsconfig.json` — does not exist
- Root `.eslintrc*` / `eslint.config.*` — does not exist
- `.github/workflows/` — directory does not exist (no CI files at all)
- `apps/mobile/babel.config.*` — does not exist
- `apps/mobile/metro.config.*` — does not exist
- `apps/mobile/app/` directory — does not exist

**Not read (blind):** `spec.md`, `vision.md`, `architecture.md`, `feature-map.md`, any other feature folder.

---

## Current State of `apps/mobile`

### Installed Dependencies

| Package | Version pinned |
|---|---|
| `expo` | `~54.0.33` |
| `react` | `19.1.0` |
| `react-native` | `0.81.5` |
| `expo-router` | `~6.0.23` |
| `expo-status-bar` | `~3.0.9` |
| `expo-blur` | `~15.0.8` |
| `expo-camera` | `~17.0.10` |
| `expo-linear-gradient` | `~15.0.8` |
| `expo-sqlite` | `~16.0.10` |
| `react-native-reanimated` | `~4.1.7` |
| `react-native-gesture-handler` | `~2.28.0` |
| `react-native-svg` | `15.12.1` |
| `@shopify/restyle` | `^2.4.5` |
| `@expo-google-fonts/nunito` | `^0.4.2` |
| `@tanstack/react-query` | `^5.100.9` |
| `zod` | `^4.4.3` |
| `zustand` | `^5.0.13` |

**Dev dependencies:** `@types/react ~19.1.0`, `typescript ~5.9.2`

### Entry Point

`package.json` `main` → `index.ts`. That file calls:
```ts
import { registerRootComponent } from 'expo';
import App from './App';
registerRootComponent(App);
```
This is the standard Expo bare entry pattern. It does **not** use `expo-router/entry`, which is required for expo-router file-based routing to activate.

### Navigation Status

`expo-router ~6.0.23` is listed as a dependency and declared as an `app.json` plugin. However:
- No `app/` directory exists (expo-router's file-based route tree directory).
- `index.ts` does not delegate to `expo-router/entry`.
- No `_layout.tsx`, no route files, no `(tabs)/` structure.
- Navigation is completely unimplemented; expo-router is installed but inert.

### Existing Theme

`@shopify/restyle ^2.4.5` is installed. No theme file (`theme.ts` / `theme.tsx`) exists anywhere in `apps/mobile`. No `ThemeProvider` is present in `App.tsx` or any other file. Restyle is installed but unused.

### Existing Components

None. The only non-config source file is `App.tsx` (the boilerplate root component).

### Existing Tests

None. No `jest.config.*`, no `vitest.config.*`, no `__tests__/` directories, no `*.test.*` or `*.spec.*` files anywhere under `apps/mobile`.

### Existing Fonts / Assets

**Fonts:** `@expo-google-fonts/nunito ^0.4.2` is installed. No `useFonts`, `Font.loadAsync`, or font loading call appears anywhere in `apps/mobile` source. Font package is installed but not loaded.

**Assets (apps/mobile/assets/):**
- `icon.png` — default Expo icon
- `splash-icon.png` — default Expo splash
- `adaptive-icon.png` — default Expo Android adaptive icon
- `favicon.png` — default web favicon

All four are the unmodified Expo scaffold defaults (no custom branding).

### Existing Screens

None. There are no screen components, no route files, and no `app/` directory.

### What App.tsx Currently Renders

```tsx
// Boilerplate scaffold
export default function App() {
  return (
    <View style={styles.container}>
      <Text>Open up App.tsx to start working on your app!</Text>
      <StatusBar style="auto" />
    </View>
  );
}
```

A hardcoded centered text string with a white background. No providers, no navigation, no theme, no data fetching, no fonts.

---

## Monorepo Tooling State

### pnpm Workspace Layout

`pnpm-workspace.yaml`:
```yaml
packages:
  - 'apps/*'
  - 'packages/*'
```
Current workspace members resolved: `apps/gateway`, `apps/mobile`, `packages/shared-types`.

### Turborepo Pipeline

`turbo.json` (schema v1, `pipeline` key — pre-Turbo 2.x stable syntax):
```json
{
  "pipeline": {
    "build":     { "dependsOn": ["^build"], "outputs": ["dist/**"] },
    "dev":       { "cache": false, "persistent": true },
    "lint":      {},
    "test":      { "dependsOn": ["^build"] },
    "typecheck": { "dependsOn": ["^build"] }
  }
}
```
Root `package.json` scripts delegate all five tasks to `turbo run <task>`. The `build` and `typecheck` tasks are upstream-dependent, meaning `shared-types` must build before `apps/mobile` typechecks.

`apps/mobile/package.json` exposes only `typecheck` as a Turbo-compatible script; it has no `build`, `lint`, or `test` script entries, so those Turbo tasks produce no work for the mobile app.

**Installed Turbo version:** `^2.9.12` at root.

### Root tsconfig

**Does not exist.** No `tsconfig.json` at the monorepo root. Each workspace package manages its own tsconfig independently.

### Root Lint Config

**Does not exist.** No `.eslintrc*`, `eslint.config.*`, or `.eslintignore` at root depth.

### CI Workflows

**None.** No `.github/` directory exists in the repository. There are no GitHub Actions workflows, no EAS Build triggers, and no automated checks of any kind.

---

## Cross-Package Wiring

### Can `apps/mobile` resolve `imaginary-friend-shared-types`?

**No.** `imaginary-friend-shared-types` is **not listed** in `apps/mobile/package.json` dependencies (direct or dev). The pnpm workspace does register `packages/shared-types` as a workspace package (confirmed in `pnpm-lock.yaml`), but without an explicit dependency entry in mobile's `package.json`, pnpm will not hoist or link the package for mobile. Any import of `imaginary-friend-shared-types` in mobile source would fail at both typecheck and runtime.

### What Does shared-types Export?

`packages/shared-types/src/index.ts` barrel-exports:
- `./primitives` — base primitive types/schemas
- `./animation-cue` — animation cue types
- `./memory` — memory types
- `./turn-envelope` — turn envelope types
- `./sse-response` — SSE response types
- `./providers/index` — provider interfaces (LLM, moderation, STT, TTS, vision)

The package has a compiled `dist/` directory present (CJS, `NodeNext` module resolution). `package.json` points `main` → `dist/index.js` and `types` → `dist/index.d.ts`.

### TS Path Mappings

`apps/mobile/tsconfig.json` extends `expo/tsconfig.base` and adds only `strict: true`. No `paths` overrides exist. Expo's base tsconfig does not add workspace-level path aliases. There are no TS path mappings resolving `imaginary-friend-shared-types` → a local source path.

---

## Reanimated v4 Readiness

### Installed Version

`react-native-reanimated@4.1.7` — confirmed in `package.json` (`~4.1.7`) and resolved in `pnpm-lock.yaml` (`react-native-reanimated@4.1.7`).

### New Architecture

`app.json` has `"newArchEnabled": true` at top level. Reanimated v4 requires New Architecture; this flag is set correctly.

### Babel Plugin

**No `babel.config.*` file exists** in `apps/mobile`. Reanimated ≤3 requires `react-native-reanimated/plugin` in `babel.config.js`. In Reanimated v4 with New Architecture, the worklet babel transform has been moved to the metro transformer and the explicit babel plugin is **no longer required** (the `react-native-worklets` package handles it automatically). However, the complete absence of a `babel.config.js` means any other Babel-dependent transforms (e.g., decorators, class properties) also have no configuration surface.

### app.json Plugins

Current plugins array: `["expo-router", "expo-sqlite"]`. No `react-native-reanimated` plugin entry. Reanimated v4 does not require an app.json plugin (unlike e.g. expo-camera), so this absence is not a gap for Reanimated itself.

### Worklets Peer

`pnpm-lock.yaml` confirms `react-native-worklets@0.8.3` is resolved as a peer/transitive dependency of Reanimated 4.1.7 — present and version-matched.

**Assessment:** Reanimated v4 is installed and the New Architecture flag is set. The lack of a babel plugin is expected for v4+NewArch. No blocking Reanimated configuration issues found.

---

## Dependency Graph Audit — Forbidden Analytics SDKs

**Command run:**
```powershell
cd D:\Repos\imaginary-friend
pnpm --filter imaginary-friend-mobile list --depth 5 2>&1 |
  Select-String -Pattern 'mixpanel|amplitude|firebase|segment|posthog|heap|@sentry' -CaseSensitive:$false
```

**Output:** *(empty — no matches)*

Additionally, a full-text search of `pnpm-lock.yaml` for the same patterns returned no matches.

**AP-12 forbidden analytics SDKs detected: 0**

Packages checked: Mixpanel, Amplitude, Firebase Analytics, Segment, PostHog, Heap, Sentry (`@sentry/*`). None are present in the resolved dependency tree for `apps/mobile` or anywhere in the lock file.

---

## Gaps Observed

The following are factual absences relative to a shippable walking skeleton:

1. **No expo-router file tree** — `app/` directory does not exist. expo-router is installed but produces no routing.
2. **Wrong entry point** — `index.ts` calls `registerRootComponent(App)` instead of importing `expo-router/entry`. expo-router requires the latter to bootstrap.
3. **No scheme in app.json** — expo-router requires a `scheme` field for deep-link support. It is absent.
4. **No Restyle theme** — `@shopify/restyle` is installed but there is no theme definition file and no `ThemeProvider` wrapping the component tree.
5. **Fonts not loaded** — `@expo-google-fonts/nunito` is installed but `useFonts()` or `Font.loadAsync()` is never called. No font loading / splash-hold logic exists.
6. **No screens or route components** — zero screen files, no layouts, no navigation hierarchy.
7. **No test infrastructure** — no test runner (`jest`, `vitest`), no test config, no test files. The Turbo `test` task produces no output for mobile.
8. **No lint script** — `apps/mobile/package.json` has no `lint` script. Turbo `lint` task is a no-op for mobile.
9. **No build script** — `apps/mobile/package.json` has no `build` script. The Turbo `build` pipeline skips mobile entirely.
10. **`imaginary-friend-shared-types` not wired** — not listed as a dependency; cannot be imported from mobile source.
11. **No CI** — no `.github/workflows/` directory; no automated lint, typecheck, or build checks.
12. **No root tsconfig or eslint** — no shared TS or lint configuration at monorepo root; each package is fully isolated.
13. **expo-camera installed but undeclared** — `expo-camera ~17.0.10` is installed but there are no permission strings (`NSCameraUsageDescription`, `CAMERA` Android permission) in `app.json`, which will cause App Store / Play Store rejection or runtime crash if camera is used.
14. **userInterfaceStyle: "light" only** — dark mode is not configured. App will not respond to system dark mode preference.
15. **Default Expo assets** — all icon, splash, and adaptive-icon assets are unmodified Expo scaffold defaults.

---

## Risks Discovered

1. **Wrong entry point will silently break routing** — `registerRootComponent(App)` bypasses expo-router's bootstrapping entirely. Switching to `expo-router/entry` is a breaking change to the current (albeit empty) entry contract; it must be done before any route is added or expo-router will never activate.

2. **Missing `scheme` blocks expo-router** — expo-router 6.x emits warnings and some navigation APIs fail without a `scheme` in `app.json`. Must be added before any deep-link or universal-link feature is tested.

3. **Restyle `ThemeProvider` crash risk** — Wrapping any Restyle component without a `ThemeProvider` causes a runtime error. If any Restyle component is added before the provider is wired, the app will crash on mount.

4. **Font FOUT / flash** — Without `useFonts` + splash screen hold (`SplashScreen.preventAutoHideAsync`), any UI that references Nunito font will render with the system fallback until the font loads (if it ever loads). The scaffold has no splash-hold logic.

5. **`shared-types` import failure** — Any developer who adds `import ... from 'imaginary-friend-shared-types'` in mobile source will get a TypeScript error at typecheck and a module-not-found error at runtime until `"imaginary-friend-shared-types": "workspace:*"` is added to `apps/mobile/package.json`.

6. **`expo-camera` permission gap** — Camera permissions are not declared in `app.json`. Any EAS Build or production build that exercises camera will be rejected by the stores or crash with a permission-denied error.

7. **No babel.config.js surface** — While Reanimated v4 doesn't need a babel plugin, the complete absence of `babel.config.js` means there is no place to add transforms if needed (e.g., `babel-plugin-module-resolver` for path aliases, any decorator support). Adding one later is straightforward but it's a gap if any transform is needed before first commit.

8. **Metro config absent** — No `metro.config.js` means no custom asset extensions (e.g., `.svg` as a React component via `react-native-svg-transformer`), no monorepo symlink resolution tuning, and no custom resolver. `react-native-svg` is installed but SVG-as-component usage (via transformer) requires a metro config entry.

9. **Turbo pipeline skips mobile build** — `apps/mobile` has no `build` script, so `turbo run build` produces zero artifacts for mobile. If CI ever runs `turbo build`, mobile is silently skipped rather than flagged.

10. **TypeScript version mismatch** — Root devDeps pin `typescript: 5.6`; `apps/mobile` devDeps pin `typescript: ~5.9.2`; `packages/shared-types` devDeps pin `typescript: 5.6`. These are different TS versions resolving in the same pnpm virtual store. Type-level incompatibilities (e.g., new lib types in 5.9) could surface as unexplained type errors when mobile imports shared-types output.
