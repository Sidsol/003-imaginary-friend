# Pre-Implementation Project Checklist: Imaginary Friend

<!-- CRISPY Project Phase: YIELD → produces project-checklist.md -->
<!-- Validates that the project-level CRISPY run is ready to fan out into feature-level CRISPY runs. -->

**Validated:** 2026-05-10
**Project folder:** `crispy-docs/projects/003-imaginary-friend/`
**Validator:** `crispy-project-yield` (single sub-agent run; SUBAGENTS.md §10 independence-of-reviewers caveat unchanged from prior gates — runtime `read_agent` not exposed)
**Monorepo:** `D:\Repos\imaginary-friend` (single git monorepo, three pnpm-workspace packages)

---

## Artifact Completeness

| Phase           | Artifact                  | Status | Notes |
|-----------------|---------------------------|--------|-------|
| Clarify         | vision.md                 | ✅     | Created 2026-05-09; 10 sections; TH-01..TH-08 (all P1); SM-01..SM-06; A-01..A-17; Q-01..Q-09. |
| Research        | domain-research.md        | ✅     | Created 2026-05-09; `⚠️ Blind Research` header present (line 6); no vision-leakage (no character names, no project name, no TH-NN refs). |
| Intention       | architecture.md           | ✅     | All 7 required anchors present: §3 `{#tech-stack}`, §4 `{#repositories}`, §5 `{#service-boundaries}`, §6 `{#data-model}`, §7 `{#cross-cutting}`, §8 `{#deployment}`, §9 `{#anti-patterns}`. |
| Intention       | scaffold-report.md        | ✅     | Created 2026-05-10; single monorepo at `D:\Repos\imaginary-friend`; 3 packages initialized; 3 findings closed (F-1 SDK drift, F-2 SSE plugin name, F-3 react-dom peer-dep deferred). |
| Structure       | feature-map.md            | ✅     | Created 2026-05-10; 12 features (under 15-feature soft threshold); machine-readable `## Feature Dependency Graph (Machine-Readable)` YAML block present; 4 auto-splits logged. |
| Plan            | roadmap.md                | ✅     | Created 2026-05-10; 3 milestones (M1 walking-skeleton, M2 voice-loop, M3 full MVP); 12-of-12 feature coverage, no orphans/duplicates. |
| Review gates    | review-gates.yaml         | ✅     | All four project-phase gates recorded `passed`: `architecture`, `scaffold`, `feature_map`, `roadmap`. |

---

## 1. Completeness Checks

- [x] **1.1 — All 5 prior phases produced their artifacts.** ✅ Vision, domain-research, architecture, scaffold-report, feature-map, roadmap all present in `crispy-docs/projects/003-imaginary-friend/`.
- [x] **1.2 — `architecture.md` has all 7 required section anchors.** ✅ Verified by grep: `{#tech-stack}` (L59), `{#repositories}` (L118), `{#service-boundaries}` (L132), `{#data-model}` (L247), `{#cross-cutting}` (L293), `{#deployment}` (L348), `{#anti-patterns}` (L365). `crispy-scaffold` and feature-level `intent.md` inheritance both resolvable.
- [x] **1.3 — `feature-map.md` contains the machine-readable feature dependency graph YAML block.** ✅ Block at L44 (`## Feature Dependency Graph (Machine-Readable)`); 12 entries 001..012; every feature has `id`/`name`/`folder`/`theme`/`priority`/`estimated_slices`/`depends_on`/`parallelizable`/`auto_split_from`.
- [x] **1.4 — All 12 feature folders exist under `features/NNN-feature-name/`.** ✅ Directory listing confirms: `001-shared-types-schemas-and-providers`, `002-mobile-foundation-and-design-system`, `003-gateway-foundation-and-auth`, `004-gateway-kid-safe-sandwich`, `005-durable-kid-safe-memory`, `006-companion-pick-and-naming`, `007-voice-loop-gateway-streaming`, `008-voice-loop-mobile-client`, `009-animation-cue-protocol-and-runtime`, `010-activity-modes-skeleton`, `011-adaptive-content-reading-and-math`, `012-multimodal-camera-exploration`. Folder names match YAML `folder:` values 1:1.

---

## 2. Consistency Checks

- [x] **2.1 — Every theme TH-01..TH-08 in `vision.md §4` is covered by ≥ 1 feature in `feature-map.md`.** ✅ TH-01 → {001, 002, 005, 006}; TH-02 → {007, 008}; TH-03 → {010}; TH-04 → {011}; TH-05 → {012}; TH-06 → {003, 004, 005}; TH-07 → {009}; TH-08 → {002}. No P1 theme is missing.
- [x] **2.2 — Every feature 001..012 in `feature-map.md` YAML graph appears in some milestone in `roadmap.md`. No orphans, no duplicates.** ✅ M1 → {001, 002, 003}; M2 → {004, 005, 006, 007, 008, 009}; M3 → {010, 011, 012}. Coverage check in roadmap.md L96 reads "total 12, no orphans, no duplicates. ✓".
- [x] **2.3 — `architecture.md §4` repos (3 packages) match `scaffold-report.md`'s Repos Initialized table (3 packages).** ✅ Both list `imaginary-friend-mobile` (apps/mobile), `imaginary-friend-gateway` (apps/gateway), `imaginary-friend-shared-types` (packages/shared-types). Single git monorepo at `D:\Repos\imaginary-friend` is the canonical root.
- [x] **2.4 — No contradictions between `architecture.md §3 Tech Stack` and per-feature briefs.** ✅ Spot-checks: feature 002 cites Expo SDK 54 / Reanimated 4 / Restyle / Nunito (matches §3 SDK-54 post-scaffold pins); feature 003 cites Fastify ^5 / `fastify-sse-v2` unscoped (matches §3 post-F-2 row + scaffold-report F-2 closure); feature 004 cites `omni-moderation-latest` (matches §3 Moderation row); feature 007 cites `gpt-5` / `gpt-4o-transcribe` / `tts-1-hd nova` (matches §3 LLM/STT/TTS rows). No library cited in a brief is absent from §3, and no version is older than the §3 pin.

---

## 3. CRISPY Quality Gates

- [x] **3.1 — Domain research was blind.** ✅ `domain-research.md` L6 carries `> ⚠️ **Blind Research:** Conducted without knowledge of the project vision or planned product.`; HTML comment L4 reads `BLIND research. Do NOT read vision.md.`. Grep confirms zero leakage: no character names `Pip` / `Mochi` / `Violet` / `Sunny` / `Minty` (word-bounded); no project name "Imaginary Friend"; no `TH-0N` theme references.
- [x] **3.2 — All review gates passed.** ✅ `review-gates.yaml`: `gates.architecture.status: passed` (re-gate after 12 patches + GPT-5 swap; 1 low fixed inline post-gate); `gates.scaffold.status: passed` (3 findings resolved post-scaffold); `gates.feature_map.status: passed` (8 inheritance-quality findings patched inline); `gates.roadmap.status: passed` (3 findings closed inline including F-H-01 `4-week` rewrite). Single-fallback-reviewer posture (per `SUBAGENTS.md §10` runtime constraint) is documented in each gate's `notes` block and does NOT block project yield.
- [x] **3.3 — No oversized features (every feature `estimated_slices ≤ 10` OR has `auto_split_from`).** ✅ Maximum estimate is 7 slices (features 002 and 011). The 4 features with `auto_split_from` (003, 004 from `kid-safe-gateway-core`; 007, 008 from `voice-loop-streaming-pipeline`) all have corresponding Auto-Split Log entries in `feature-map.md §Auto-Split Log`.
- [x] **3.4 — All P1-safety anti-patterns from `architecture.md §9` have feature-brief owners.** ✅ Verified against the `cleanup_2026_05_10` block in `review-gates.yaml` and the feature-map briefs: AP-06 → 004; AP-07 → 004 + 006; AP-10 → 005; AP-12 → 002 + 003 (CI dep-allowlist + first-party `pino` metrics); AP-14 → 012; AP-15 → 004; AP-19 → 004; AP-20 → 004 + 011. Citations are name-based (immune to §9 renumbering).
- [x] **3.5 — No live calendar dates or time estimates in `roadmap.md`.** ✅ Grep for `4-week` / `8 weeks` / `Q1 2026` / `Q2 2026` / `by end of` / `in N weeks` returns hits only inside `## Reviewer Findings` (documentation of the closed F-H-01 finding) — allowed per the task exception. The two live occurrences of `4-week` (M2 *Risk notes* L51, R-02 row L158) were rewritten to `ASR comparison benchmark` per the roadmap cleanup of 2026-05-10. The `Created: 2026-05-10` artifact provenance header is template-conventional and out of scope per the rule.

---

## 4. Pre-Handoff Readiness

- [x] **4.1 — Scaffolded monorepo has at least one git commit.** ✅ `git -C D:\Repos\imaginary-friend log --oneline -1` returns `2912093 (HEAD -> main) chore: initial scaffold from CRISPY (003-imaginary-friend)`. Matches the expected amended SHA in `review-gates.yaml gates.scaffold.initial_commit_sha`.
- [x] **4.2 — `crispy-docs/` is NOT inside the scaffolded monorepo.** ✅ Project artifacts live at `D:\Repos\crispy-docs\projects\003-imaginary-friend\`, parallel to (not inside) `D:\Repos\imaginary-friend\`. No `.gitignore` change to the scaffolded repo is required.
- [x] **4.3 — Three workspace packages exist with matching `package.json` `name` fields.** ✅ `apps/mobile/package.json` → `imaginary-friend-mobile`; `apps/gateway/package.json` → `imaginary-friend-gateway`; `packages/shared-types/package.json` → `imaginary-friend-shared-types`. All three names match the kebab-case names in `architecture.md §4 Repositories`.

---

## Scaffold Status

- [x] **All repos in `architecture.md §4` initialized as local git repos.** ✅ Single git monorepo with three pnpm-workspace packages — `crispy-scaffold` succeeded interactively; no packages deferred.
- [x] **`scaffold-report.md` ends with copy-paste commands for remote creation.** ✅ Section *Remote Creation Commands (Copy-Paste)* contains both `gh repo create` and Azure DevOps `az repos create` commands. CRISPY did not call the remote API (per the rule).

---

## Hand-off Readiness

- [x] **`project-manifest.yaml` written and `ready: true`.** ✅ See `project-manifest.yaml` in this folder. `feature_graph` is a verbatim copy of `feature-map.md`'s machine-readable block (12 entries 001..012); `review_gates` is a verbatim copy of `review-gates.yaml`'s `gates` map (4 entries: architecture / scaffold / feature_map / roadmap, all `passed`).
- [x] **Feature folders pre-created so `@crispy <feature-folder>` can resume into a feature-level run.** ✅ All 12 `features/NNN-feature-name/` directories exist (empty); each will inherit `architecture.md` (§3 tech-stack, §4 repositories, §5 service-boundaries, §6 data-model, §7 cross-cutting, §8 deployment, §9 anti-patterns) and `domain-research.md` (blind-research evidence base) when the feature-level Clarify phase runs.

---

## Issues Found

<!-- Each issue MUST also appear as a blocker in project-manifest.yaml when ready=false. -->

**None.** All validation checks returned ✅. There are no blockers. The project is ready for feature-level CRISPY runs.

Informational notes (non-blocking):

- **Independence-of-reviewers caveat (carried-over from architecture / feature-map / roadmap gates).** Per `SUBAGENTS.md §10`, project-phase review gates would normally be run by two independent reviewers (`spec-review` then `code-review`). The runtime's `read_agent` tool was not exposed in this environment, so a single fallback reviewer (`*-review-finalizer`) performed both passes for each of the four gates. This caveat is documented in each gate's `notes` field in `review-gates.yaml`. It does NOT block project yield — the gates are recorded as `passed` with the fallback posture explicit. Maximum-rigor re-runs with two independent reviewers can be commissioned later if desired.
- **Reanimated 4 worklet API closure deferred to M1.** `architecture.md §10 OQ-09` and `scaffold-report.md F-1` (Expo SDK 54 drift) close inside feature 002's walking-skeleton work, gated by `roadmap.md EC-M1-5`. This is the intended sequencing, not a yield blocker.

---

## Summary

The **Imaginary Friend** project has completed all six CRISPY project-workstream phases (Clarify → Research → Intent → Structure → Plan → Yield) and is **ready for feature-level fan-out**. The project decomposes into **12 features** (all P1, under the 15-feature soft threshold; 4 auto-splits documented) sequenced into 3 milestones across an 8-wave dependency DAG (W0..W7). The **walking-skeleton** is feature **002 `mobile-foundation-and-design-system`** paired with feature **003 `gateway-foundation-and-auth`** for the smallest cross-tier vertical (feature **001** is the leaf both depend on). All 4 project review gates are `passed`; all 22 anti-patterns from `architecture.md §9` (including the 8 P1-safety classes AP-06 / AP-07 / AP-10 / AP-12 / AP-14 / AP-15 / AP-19 / AP-20) have explicit feature-brief owners; the scaffolded monorepo at `D:\Repos\imaginary-friend` has its initial commit `2912093`; and all 12 feature folders are pre-created. **No blockers.** `project-manifest.yaml` is written with `ready: true` and `fleet_eligible: true` (waves W1 / W2 / W3 / W7 each contain ≥ 2 independent features).

**Next action:** Run `@crispy <feature-folder>` for each feature in the order given by `project-manifest.yaml`'s `feature_graph`, OR invoke `@crispy-project autopilot chain:true` to walk the DAG automatically (M1 → M2 → M3, fan-out per wave).
