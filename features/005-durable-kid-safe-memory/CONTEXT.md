# Feature 005 — Inherited Context for Downstream Phases

> Companion document to `spec.md`. Captures the project-level context the orchestrator chained into the CLARIFY phase so the next phase agents (Research → Intent → Outline → Plan → Tasks → Implementation) can run without re-discovering project-level facts.

| Field        | Value                                                                                                |
|--------------|------------------------------------------------------------------------------------------------------|
| **Feature**  | 005 · durable-kid-safe-memory                                                                        |
| **Project**  | 003-imaginary-friend                                                                                 |
| **Touch zone** | `apps/mobile/**` only                                                                              |
| **Mode**     | autopilot, chained from project-level orchestrator                                                   |
| **Date**     | 2026-05-10                                                                                           |

---

## 1. Project-level inheritance map

These are the project-level documents whose decisions this feature inherits without re-litigating. Cited inline in `spec.md` by anchor.

| Doc | Section(s) | Inherited decision |
|-----|-----------|--------------------|
| `vision.md` | Q-05 | Memory is **per-device-local only**, no cloud sync, no cross-device — encoded as Resolved Decision §6.RD-2 in spec.md. |
| `vision.md` | A-12 | Single child per installed app instance — drives the `child_profiles` sentinel-id design (F-4). |
| `vision.md` | A-15 | Memory stores at minimum: companion name, child's name, birthday day/month, favourite color/toy, interests — schema in F-3 / F-4. |
| `vision.md` | A-03 (strengthened) | Voice-data minimisation & retention policy mandated at PoC scope; supervised-in-person-demo posture is the operational compensating control. |
| `vision.md` | §9 (out of scope) | No PII collection from the child, no parental dashboard, no end-user delete UI in MVP — drives the dev-mode-only factory-reset (F-14). |
| `domain-research.md` | §7 *PII leakage via durable memory* | Source of the regex category list in F-7 (street_address, honorific_lastname, email, phone, age_with_year_of_birth). |
| `domain-research.md` | §7 *Parasocial / attachment harm* | Source of the kind-scoped retention design (AP-01 inheritance). |
| `domain-research.md` | §7 *Recording / transcript retention* | Amazon Alexa $25 M FTC settlement is the cautionary precedent — no verbatim transcripts persisted anywhere (NF-5 / NF-7). |
| `architecture.md` | §3 *Database* row | `expo-sqlite` (SQLite via WAL) — F-1. |
| `architecture.md` | §3 *Validation* row | `zod` schemas via `imaginary-friend-shared-types` — F-6. |
| `architecture.md` | §3 *Expo SDK alignment note* | `npx expo install` is authoritative; `expo-sqlite ~16.0.10` (SDK 54) is the actual installed version, not the v15 informative pin — NF-8 / R-6. |
| `architecture.md` | §5 *Request envelope (POST /v1/turn)* | Size cap ≤ 64 entries OR ≤ 32 KB serialised; HTTP 413 with `{refusal_reason: "memory_envelope_too_large"}`; `prune_memory` cue contract; PII redaction guarantee at the network boundary — F-9 / F-10 / F-13. |
| `architecture.md` | §5 *Responsibilities by boundary* | Mobile owns durable kid-safe memory + write-time and pre-send PII redactor + envelope assembly; gateway is stateless w.r.t. child memory. |
| `architecture.md` | §6.1 *Mobile — Durable Kid-Safe Memory* | Canonical entity table for `Companion` / `ChildProfile` / `MemorySnippet`; PII redactor categories; kind-scoped retention — F-3 / F-4 / F-5 / F-7. |
| `architecture.md` | §7 *Voice-data minimisation & retention* | "The only durable conversational artefact is PII-redacted `MemorySnippet` summary text per §6.1; raw transcripts are never written to disk." — NF-5 / NF-7. |
| `architecture.md` | §7 *Logging / observability* | In-process logging only; no third-party analytics SDK — NF-6 / NF-10. |
| `architecture.md` | §9 AP-01 | Parasocial-attachment compensating controls (kind-scoped retention is one) — US-03 / F-11 / F-12. |
| `architecture.md` | §9 AP-10 | PII leakage via durable memory — F-7 / F-8 / F-9 / NF-5. |
| `architecture.md` | §9 AP-11 | Recording / transcript retention — mobile durable memory is a single SQLite file and a single delete-button operation. |
| `architecture.md` | §9 AP-22 | Right-to-be-forgotten — dev-mode factory-reset (F-14 / F-15); supervised-in-person-demo posture is the production stance. |
| `architecture.md` | §10 OQ-04 | Memory schema must stay export-friendly for the future Parent-app project — UUID v7 ids, no opaque blobs, no opaque vector embeddings — §6.RD-4. |
| `feature-map.md` | L210-216 | The feature brief (goals + architecture-section references + four feature-level open questions). |
| `project-manifest.yaml` | `feature_graph[005]` | `depends_on: [001, 002]`; `theme: TH-01, TH-06`; `priority: P1`; `estimated_slices: 5`; `parallelizable: true`. |
| `features/001-shared-types-schemas-and-providers/spec.md` | FR-03..FR-08 | Schemas this feature imports verbatim — `Companion`, `ChildProfile`, `MemorySnippet`, `MemoryRecord`, `KidSafeRequest`, `validateMemoryEnvelopeSize`. |
| `features/002-mobile-foundation-and-design-system/spec.md` + `implementation-log.md` | All sections | Confirms the mobile foundation already provides: `expo-sqlite ~16.0.10`, Jest (`jest-expo`), `@testing-library/react-native`, ESLint, AP-12 dep-allowlist gate, Restyle theme, `/gallery` screen, `FrostedCard` + `Text` primitives, `FloatingCompanion` worklet. |

---

## 2. Stack snapshot (verified from monorepo, 2026-05-10)

From `D:\Repos\imaginary-friend\apps\mobile\package.json` (authoritative — matches what is actually installed):

| Concern              | Resolved version                                                                                       |
|----------------------|--------------------------------------------------------------------------------------------------------|
| Expo SDK             | `^54.0.33`                                                                                              |
| React Native         | `0.81.5`                                                                                                |
| React                | `19.1.0`                                                                                                |
| TypeScript           | `~5.9.2` (strict mode on per `tsconfig.json`)                                                          |
| `expo-sqlite`        | `~16.0.10` ← **the version we target. NOT the architecture.md §3 informative `^15`.**                  |
| `expo-router`        | `~6.0.23`                                                                                               |
| `zod`                | `^4.4.3` (via workspace dep on `imaginary-friend-shared-types`)                                        |
| `imaginary-friend-shared-types` | `workspace:*` (already wired)                                                                |
| Test framework       | `jest ^29.7.0` + `jest-expo ~54.0.7` + `@testing-library/react-native ^12.9.0`                         |
| Lint                 | `eslint ^8.57.1` + `eslint-config-expo ^9.2.0` + `@typescript-eslint/* ^8.20.0` + react-hooks plugin   |
| Dep-allowlist gate   | `apps/mobile/scripts/check-dep-allowlist.mjs` (AP-12 enforcement; runs as part of `turbo run build`)   |
| Package manager      | `pnpm 9.15.9` (root `packageManager` field, set by feature 002)                                        |
| Build orchestrator   | `turbo ^2.9.12` (uses `tasks` key, not `pipeline`)                                                      |

**Missing from the current install:** a UUID v7 generator. `expo-crypto` provides v4 only; `crypto.randomUUID()` is v4 only. **Plan-phase task:** add `uuid ^11.x` (verified clean against the AP-12 allowlist before adding), or implement a minimal v7 per RFC 9562 (~30 lines). Tracked as Risk R-5 in spec.md.

---

## 3. Files this feature is allowed to touch

Per the orchestrator's touch zone instruction (`apps/mobile/**` only) and the file-plan sketch in spec.md §12:

### New files (all under `apps/mobile/src/memory/`)

- `database.ts`, `schema.sql.ts`, `redactor.ts`, `uuid.ts`, `companions.ts`, `childProfile.ts`, `snippets.ts`, `envelope.ts`, `factoryReset.ts`, `index.ts`
- `__tests__/redactor.test.ts`, `__tests__/storage.test.ts`, `__tests__/retention.test.ts`, `__tests__/envelope.test.ts`, `__tests__/factoryReset.test.ts`

### Modified files

- `apps/mobile/app/(root)/gallery.tsx` — add the dev-only "Developer · Memory" section + factory-reset button (F-14). **No other modifications.**
- `apps/mobile/package.json` — add a single dep (`uuid` or equivalent UUID v7 source per R-5).

### Off-limits (per orchestrator)

- `packages/shared-types/**` — schemas owned by feature 001.
- `apps/gateway/**` — owned by features 003/004/007.
- Root `turbo.json`, `pnpm-workspace.yaml`, root `package.json`, `.github/workflows/**` — already configured by feature 002.
- Any companion-picker UI (feature 006 territory).
- Any voice-loop / SSE / mic-capture code (feature 008 territory).

---

## 4. Orchestrator-locked decisions (re-stated for downstream agents)

These were inline answers from the orchestrator and are encoded as **Resolved Decisions** in spec.md §6, not Open Questions. Downstream phases MUST NOT re-open them.

1. **§6.RD-1** — Redactor rule-set migration is **on read/send**, NOT bulk re-write. `redactor_version` column is diagnostic-only; send-time pass uses the current binary's rules. (Architecture §5 contractual reason: a record written under v1 might be sent under v3.)

2. **§6.RD-2** — Storage is **per-device-local only** (`vision.md Q-05` lock); `expo-sqlite` default app-private path; WAL enabled; factory-reset wipes the file.

3. **§6.RD-3** — `kind=fact` expiry is a **30-minute wall-clock TTL since `last_accessed_at`** (NOT app-lifecycle hooks). Sweep at app start + pre-envelope-build.

4. **§6.RD-4** — Export-friendly schema constraints: **UUID v7 ids**, **no opaque blobs**, **no opaque vector embeddings in v1**, **`schema_version: int` on every row**, **JSON-serialisable column types only**. Phase 4 review of this feature MUST verify export-friendliness as a feature-level review criterion (per `feature-map.md` L216).

---

## 5. Anti-pattern compliance checklist (for the implementer and reviewer)

| AP    | Inherited by this feature | Realisation in this feature |
|-------|---------------------------|-----------------------------|
| AP-01 | Parasocial-attachment compensating controls | Kind-scoped retention (F-11 / F-12); the LIMITED memory is itself a mitigation. Session caps + "I'm a computer program" reminders are owned by feature 004 / 008. |
| AP-10 | PII leakage via durable memory | Redactor at write site (F-8) + send site (F-9); negative test AC-16; rule set versioned (F-7). |
| AP-11 | Recording / transcript retention | NF-5 / NF-7: no raw audio, transcripts, or pre-redaction text ever persisted. The only durable text is post-redaction `MemorySnippet.content`. Factory-reset wipes in one tap (F-15). |
| AP-12 | Analytics SDK leakage | NF-6: this feature MUST NOT add any pkg that fails `apps/mobile/scripts/check-dep-allowlist.mjs`. CI gate is the enforcement. |
| AP-22 | Right-to-be-forgotten | Dev-mode factory-reset (F-14 / F-15) + supervised-demo posture; both are documented compensating controls per architecture §9 AP-22 *Operational caveat*. |

This feature does NOT directly touch AP-02..AP-09, AP-13..AP-21 — those are owned by other features (gateway moderation sandwich, voice loop, refusal taxonomy, etc.) and are out of this feature's touch zone.

---

## 6. Downstream phase guidance

### Research (next phase)

The Research agent should:

- Confirm the exact `expo-sqlite ~16.0.10` async API surface (`openDatabaseAsync`, `execAsync`, `getFirstAsync`, `getAllAsync`, `runAsync`, `closeAsync`, `deleteDatabaseAsync`) and the WAL-mode pragma form for v16.
- Confirm the UUID v7 dependency choice (R-5): `uuid ^11.x` is the recommended path; verify it passes the AP-12 allowlist (`apps/mobile/scripts/check-dep-allowlist.mjs`) before committing.
- Survey existing examples of `expo-sqlite` + Jest under `jest-expo` to confirm the test strategy (in-memory `:memory:` URI vs. temp-file DB per test) — affects `__tests__/storage.test.ts` setup.
- Confirm the JavaScript runtime cost of `JSON.stringify(snippets).length` for size-cap checking on the §5 hot path (NF-3) — should be trivially under 50 ms at ≤ 64 snippets, but worth a sanity check.
- Confirm regex APIs Compatible with Hermes (RN's default JS engine) for the F-7 redactor — particularly lookbehind support if the patterns end up needing it.

### Intent (after Research)

The Intent agent should:

- Build the architecture analysis around the §6.1 / §5 / §7 / §9 AP-01 / AP-10 / AP-22 anchors enumerated in §1 of this CONTEXT.md.
- Explicitly call out the **single-mutator** architectural rule (NF-1) so the Plan agent doesn't accidentally introduce a worker thread or a second SQLite handle.
- Surface any architectural finding (high/medium severity) it discovers against this spec — particularly if the proposed file plan in spec.md §12 needs restructuring to honour single-mutator + send-site-redaction-as-contract.

### Plan (after Intent / Outline)

The Plan agent should:

- Produce the authoritative file-by-file change plan; spec.md §12 is informative.
- Confirm the slice count (the project-manifest estimate is 5; the spec naturally decomposes into: S1 database+bootstrap, S2 redactor+writeSnippet, S3 retention+sweep, S4 envelope builder + trimForOverflow + size cap, S5 factory-reset UI + dev-only gating).
- Codify the `uuid` dep addition as an explicit task with the AP-12 allowlist verification step before-and-after.

---

*End of CONTEXT.md.*
