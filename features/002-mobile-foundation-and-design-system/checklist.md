# Checklist: 002 Mobile Foundation & Design System

**Agent:** crispy-yield (autopilot)
**Date:** 2026-05-10
**Feature:** 002-mobile-foundation-and-design-system
**Project:** 003-imaginary-friend

---

## Artifact Inventory

| File | Present | Size hint |
|------|---------|-----------|
| `spec.md` | ✓ | ~29 KB — full functional requirements F-1…F-7, NF-1…NF-5, CT-1…CT-5, acceptance criteria, risks |
| `research.md` | ✓ | ~12 KB — blind audit of `apps/mobile` and monorepo tooling; 15 gaps, 10 risks identified |
| `intent.md` | ✓ | ~25 KB — module layout, theme architecture, navigation, Reanimated wiring, CI architecture, Reviewer Findings (9 findings, gate: passed) |
| `outline.md` | ✓ | ~27 KB — 7 slices S1…S7, wave map, fleet eligibility, slice dependency graph YAML, reviewer carry-forward table |
| `plan.md` | ✓ | ~38 KB — files to create/modify, key signatures, test plan per slice, risks, Revision Log (8 corrections) |
| `tasks.md` | ✓ | ~30 KB — 56 tasks across 7 slices; P1/P2/P3 priority; [P] fleet markers; task summary table |
| `review-gates.yaml` | ✓ | ~15 lines — intent: passed, plan: passed (after retry + 2 surgical edits) |
| `checklist.md` | ✗ (this file) | Being produced now |
| `implementation-manifest.yaml` | ✗ | Being produced now |

---

## Cross-Document Consistency

### Spec functional requirements ↔ outline slices ↔ plan/tasks

| Spec req | Maps to slices | Tasks covering it | Status |
|----------|---------------|-------------------|--------|
| F-1 Restyle theme + tokens | S2 | S2.1–S2.6 | ✅ PASS |
| F-2 Nunito font loading + guard | S3 | S3.1–S3.7 | ✅ PASS |
| F-3 GradientBackground | S4 | S4.2 | ✅ PASS |
| F-4 FrostedCard | S4 | S4.3 | ✅ PASS |
| F-5 Five companion SVG components | S5 | S5.2–S5.7 | ✅ PASS |
| F-6 expo-router two-screen skeleton | S3 | S3.2–S3.5 | ✅ PASS |
| F-7 Idle-float worklet smoke test | S6 | S6.2–S6.4 | ✅ PASS |
| NF-1 WCAG 2.2 AA contrast | S2 | S2.2 (inline WCAG comments) | ✅ PASS |
| NF-2 Reduced-motion fallback | S6 | S6.2 (two-effect pattern) | ✅ PASS |
| NF-3 Dynamic Type (maxFontSizeMultiplier) | S3 | S3.3 | ✅ PASS |
| NF-4 60 fps idle motion | S6 | S6.2 (dev-time gate comment), S6.5 | ✅ PASS |
| NF-5 Tablet maxWidth: 480 clamp | S4 | S4.2a (ContentClamp), S4.5, S4.6, S5.8, S6.4 | ✅ PASS |
| CT-1 Turborepo affected-graph | S1, S7 | S1.5, S7.8 | ✅ PASS |
| CT-2 pnpm scripts (typecheck/lint/test) | S1, S7 | S1.3, S7.6 | ✅ PASS |
| CT-3 Jest smoke test suite (5 tests) | S7 | S7.4 (all 5 CT-3 tests) | ✅ PASS |
| CT-4 ESLint configuration | S7 | S7.5 | ✅ PASS |
| CT-5 Dep-allowlist guard (AP-12) | S1, S7 | S1.5, S7.7–S7.8 | ✅ PASS |

**Result: PASS — every F-N, NF-N, and CT-N maps to ≥1 named task.**

### Intent Reviewer Findings ↔ plan Revision Log + task assignments

| Finding | Severity | Addressed in | Evidence in tasks.md |
|---------|----------|-------------|----------------------|
| Component naming/path inconsistency (`FloatingCompanion.tsx` not `MotionFloat.tsx`) | medium | S6 | S6.3 task explicitly calls out correct path |
| AP-12 Sentry carve-out → prohibit `@sentry/react-native` entirely | medium | S7 | S7.7 forbidden list includes `@sentry/react-native` |
| Smoke-test path → `src/__tests__/smoke.test.tsx` | low | S7 | S7.4 uses spec CT-3 path |
| NF-4 dev-time gate → document Profiler requirement in hook contract | low | S6 + S7 | S6.2 NF-4 comment; S7.11 review criterion |
| `useIdleFloat` reduced-motion async race → two-effect pattern | low | S6 | S6.2 two-effect pattern explicitly specified |
| Turbo dep-allowlist must be package-scoped (`imaginary-friend-mobile#build`) | medium | S7 | S7.8 uses package-scoped override |
| Jest devDeps + Reanimated mock (`jest-expo`, `@testing-library/react-native`, `@types/jest`, `jestSetup.ts`) | medium | S7 | S7.1–S7.3 tasks |
| `SplashScreen` import from `'expo'`; `preventAutoHideAsync()` already called by `expo-router/entry` | medium | S3 | S3.2 explicitly imports from `'expo'` and skips `preventAutoHideAsync` |
| CI `--filter` direction (trailing `...`) | low | S7 | S7.9 + outline §S7 note on filter semantics |

**9 / 9 findings addressed. No finding deferred past S7. Result: PASS.**

### Outline slice dependency graph ↔ tasks slice ordering

Outline wave map: S1 → S2 → S3 → (S4 ‖ S5) → S6 → S7

| Dependency | Outline `depends_on` | Tasks ordering | Consistent? |
|-----------|---------------------|----------------|-------------|
| S2 depends on S1 | [S1] | S2 tasks begin after S1.7 review | ✅ |
| S3 depends on S2 | [S2] | S3.2 imports `theme` from S2 | ✅ |
| S4 depends on S3 | [S3] | S4.2 uses `ThemeProvider` from S3 | ✅ |
| S5 depends on S3 | [S3] | S5.2 uses `useTheme()` from S3 | ✅ |
| S4 ‖ S5 are independent | `parallelizable_with: [S5]` / `[S4]` | No shared files except gallery.tsx (mitigated by section component split) | ✅ |
| S6 depends on S4, S5 | [S4, S5] | S6.4 imports `FrostedCard` (S4) + `PipSvg` (S5) | ✅ |
| S7 depends on S6 | [S6] | S7.4 smoke test requires `FloatingCompanion` from S6 | ✅ |

**Result: PASS — dependency graph is fully consistent across outline and tasks.**

### Architecture OQ-09 closure mechanism

- **S6:** `useIdleFloat.ts` exercises Reanimated 4 stable API (`useSharedValue`, `useAnimatedStyle`, `withRepeat`, `withTiming`, `withSequence`) on the UI thread; `FloatingCompanion` renders on home screen.
- **S7:** Jest smoke test (`src/__tests__/smoke.test.tsx` test 4) — `<FloatingCompanion><PipSvg/></FloatingCompanion>` renders under mocked Reanimated; asserts mount-without-throw. Scope of CI claim correctly scoped to "mounts without throw under mocked Reanimated" (device-level v4 worklet validation is a dev-time gate).

**Result: PASS — OQ-09 closure mechanism exists in both S6 (worklet) and S7 (Jest smoke test under mock).**

### Architecture AP-12 enforcement mechanism

- **S7:** `apps/mobile/scripts/check-dep-allowlist.mjs` — Node ESM script scans full pnpm prod dependency tree, asserts absence of 11 forbidden package patterns (including `@sentry/react-native` at PoC scope per Reviewer Finding).
- **S7:** `turbo.json` package-scoped override `"imaginary-friend-mobile#build": { "dependsOn": ["dep-allowlist", "^build"] }` — dep-allowlist fails build before EAS is invoked. Global `build` task untouched (gateway and shared-types unaffected).
- **S7:** `.github/workflows/mobile-ci.yml` runs `dep-allowlist` as part of CI.

**Result: PASS — dep-allowlist script + Turborepo wiring + CI workflow all present in S7.**

### Minor flag — spec F-1 theme colour structure vs. plan HIGH-2 correction

Spec F-1 describes companion palette tokens as nested objects (`colors.companionPip.primary`). Restyle `BaseTheme.colors` enforces `{[k: string]: string}` (flat). Plan Revision Log HIGH-2 correctly restructured to flat keys (`companionPipPrimary`, `companionPipSoft`, `companionPipGlow` etc.) plus a standalone `companionPalettes` constant. The smoke test (S7.4 test 1) validates both the flat theme entries and the `companionPalettes` constant. The spirit of F-1 is preserved; the structural adjustment is correct and intentional. **Not a blocker.**

---

## Scope Discipline

Checked all seven artifacts for the following out-of-scope items:

| Banned item | In spec? | In research? | In intent? | In outline? | In plan? | In tasks? |
|-------------|----------|-------------|------------|------------|---------|---------|
| Voice loop / mic capture / STT / TTS | OOS table only | ✗ | ✗ | ✗ | ✗ | ✗ |
| Captions overlay component | OQR-3 (explicitly deferred) | ✗ | ✗ | ✗ | ✗ | ✗ |
| Companion picker UX | OOS table only | ✗ | ✗ | ✗ | ✗ | ✗ |
| Memory persistence / SQLite reads-writes | OOS table only | ✗ | ✗ | ✗ | ✗ | ✗ |
| Activity-mode switching logic | OOS table only | ✗ | ✗ | ✗ | ✗ | ✗ |

**Result: PASS — no banned scope item appears as implementation work in any artifact.**

---

## Stack Lock Compliance

### `intent.new_dependencies` — empty?

Intent §Affected Repos lists only `turbo.json`, `apps/mobile/**`, root `package.json` (scripts only), and `.github/workflows/mobile-ci.yml`. No new runtime packages are introduced beyond those already in `apps/mobile/package.json`. All runtime deps (expo, react-native, expo-router, expo-blur, expo-linear-gradient, react-native-reanimated, react-native-gesture-handler, react-native-svg, @shopify/restyle, @expo-google-fonts/nunito, etc.) were pre-installed per research.md.

**Result: PASS — `intent.new_dependencies` is effectively empty (only one workspace link addition: `imaginary-friend-shared-types: workspace:*`).**

### Plan runtime dep additions

| Addition | Slice | Type | Verdict |
|----------|-------|------|---------|
| `imaginary-friend-shared-types: workspace:*` | S1 | runtime dep | ✅ Workspace link only; no new external package |
| `jest-expo` | S7 | **devDependency** | ✅ Allowed; tracked in S7 |
| `@testing-library/react-native` | S7 | **devDependency** | ✅ Allowed; tracked in S7 |
| `@types/jest` | S7 | **devDependency** | ✅ Allowed; tracked in S7 |

No new external runtime dependencies introduced. DevDeps `jest-expo`, `@testing-library/react-native`, `@types/jest` are exactly the allowed exceptions documented in the brief.

**Result: PASS — stack lock compliant.**

---

## Review Gates Summary

Source: `review-gates.yaml`

| Gate | Status | Reviewer | Mode | Findings |
|------|--------|---------|------|---------|
| `intent` | **passed** | spec-review + code-review | autopilot | 0 high, 5 medium, 4 low |
| `plan` | **passed** | spec-review + code-review | autopilot | 0 high, 0 medium, 0 low (clean after retry) |

**Plan gate notes:** Initial plan gate blocked with 2 HIGH + 4 medium/low findings. Retry applied 8 corrections (HIGH-1, HIGH-2, MEDIUM-1..5, LOW-1). Re-review surfaced one regression (ContentClamp forward-dep in S3.4 — resolved by noting S3 stub is primitive-free) and a stale typecheck command in plan.md L662/677; orchestrator applied direct surgical edits. Final state: clean.

**Result: Both gates PASSED. Plan is in its final, reviewed state.**

---

## Blockers

**None — ready for implementation.**

All cross-document consistency checks pass. All 9 reviewer findings are assigned and addressed. Both review gates passed. No scope violations. No new runtime dependencies. The `crispy-implement` agent can begin immediately at S1.

---

## Ready Verdict

**READY** — all 7 slices are fully specified, reviewed, and consistent. `crispy-implement` may start at S1 with autopilot_fleet mode (S4 ‖ S5 at Wave 2).
