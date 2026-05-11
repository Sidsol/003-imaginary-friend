# Feature Spec: 001 · shared-types-schemas-and-providers

<!-- CRISPY Phase: CLARIFY → produces spec.md -->

| Field        | Value                                                                                  |
|--------------|----------------------------------------------------------------------------------------|
| **Feature**  | 001 · shared-types-schemas-and-providers                                               |
| **Project**  | 003-imaginary-friend                                                                   |
| **Package**  | `imaginary-friend-shared-types` (`packages/shared-types`)                              |
| **Date**     | 2026-05-10                                                                             |
| **Status**   | Draft                                                                                  |
| **Author**   | CRISPY autopilot                                                                       |

---

## 1. Overview

This feature stands up the `imaginary-friend-shared-types` package as the **single canonical type/schema source** for the entire `imaginary-friend` monorepo. Every downstream feature — the mobile client, the kid-safe LLM gateway, and any future consumer — imports its domain types from here. Nothing is duplicated; nothing drifts.

The deliverables are:

1. **Zod schemas** (runtime-validated, TypeScript type inferred) for all core domain shapes.
2. **TypeScript provider interfaces** (compile-time only) for all five OpenAI provider abstractions.
3. A **barrel export** so consumers write `import { KidSafeRequest, LLMProvider } from "imaginary-friend-shared-types"`.

The package has no runtime dependencies beyond `zod`. It never imports an OpenAI SDK, an analytics SDK, or any Node-built-in that would break in a React Native / Expo environment.

---

## 2. Goals

- G-01: Produce all 8 Zod schemas covering the turn envelope, SSE response union, memory domain, and animation cue.
- G-02: Produce all 5 provider interfaces covering LLM, STT, TTS, Vision, and Moderation.
- G-03: Produce a `RefusalReason` enum Zod schema consumable by the gateway audit log and the mobile refusal renderer.
- G-04: Export everything through a single barrel `index.ts` so consumers use one import path.
- G-05: Ensure the package typechecks, builds to `dist/`, and passes a Vitest unit test suite validating every schema's parse-success and parse-failure cases.
- G-06: Zero dependencies beyond `zod`; no analytics SDK; no `openai` import; no Node-only built-ins that break in the Expo runtime.

---

## 3. Non-Goals

- **Concrete provider classes** (`OpenAILLMProvider`, etc.) — these live in `apps/gateway` (features 003/004/007).
- **Mobile UI code, gateway HTTP routing, SSE wiring** — out of scope.
- **Expo-SQLite persistence helpers** — belong to the mobile durable-memory feature.
- **Refusal copy strings** — the gateway owns the kid-redirect copy; this package owns only the enum (see OQ-01 resolution below).
- **Per-domain subpath exports** (e.g., `imaginary-friend-shared-types/memory`) — deferred to P3 / future minor version.
- **Publishing to npm** — workspace-protocol dep only; no publish step in this PoC.
- **New tech-stack picks** — architecture.md is authoritative; this feature only implements what is already decided.

---

## 4. User Stories (developer-consumer perspective)

| ID     | As a…               | I want…                                                                              | So that…                                                                         |
|--------|---------------------|--------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|
| US-01  | gateway developer   | a single typed `KidSafeRequest` envelope I can `z.parse()` on every `/v1/turn` call | the client and server cannot drift on field names or types across a refactor       |
| US-02  | mobile developer    | `KidSafeResponse` SSE event types I can discriminate with `switch (event.type)`      | the animation dispatcher and caption renderer share one source of truth           |
| US-03  | mobile developer    | `MemoryRecord`, `ChildProfile`, `Companion`, `MemorySnippet` zod schemas             | the durable-memory SQLite store and the outbound `memory_envelope` stay in sync   |
| US-04  | gateway developer   | `LLMProvider`, `STTProvider`, `TTSProvider`, `VisionProvider`, `ModerationProvider` interfaces | I can swap OpenAI for another vendor behind a type-safe facade without rewriting routes |
| US-05  | gateway developer   | a `RefusalReason` enum schema                                                        | the audit-log row and the SSE refusal event use the same typed value set          |
| US-06  | any developer       | a single barrel import path `from "imaginary-friend-shared-types"`                   | I do not need to memorize per-module paths                                        |
| US-07  | CI system           | `pnpm typecheck` + `pnpm test` both pass in `packages/shared-types`                 | any schema change that breaks a consumer is caught at the shared-types boundary    |

---

## 5. Functional Requirements

### P1 — Must ship in this feature

| ID      | Requirement                                                                                                                                               |
|---------|-----------------------------------------------------------------------------------------------------------------------------------------------------------|
| FR-01   | `RefusalReason` exported as a Zod `z.enum([...])` covering all values in §6.2 of architecture.md plus `memory_envelope_too_large` and `rate_limit`.       |
| FR-02   | `AnimationCue` exported as a Zod object schema: `name` ∈ `["float","pop","wave","slide","ripple","pulse","shimmer"]`, `intensity` 0..1 default 1, `delay_ms` int 0..2000 default 0. |
| FR-03   | `Companion` Zod schema: `id` (uuid string), `archetype` ∈ `["pip","mochi","violet","sunny","minty"]`, `display_name` string, `accent_overrides` partial record of color overrides, `created_at` ISO-timestamp. |
| FR-04   | `ChildProfile` Zod schema: all fields optional — `first_name?`, `birthday?` (month 1-12, day 1-31 object; **no year**), `favorite_color?`, `favorite_toy?`, `interests` string array. |
| FR-05   | `MemorySnippet` Zod schema: `id` (uuid string), `kind` ∈ `["preference","fact","story-state"]`, `content` string, `created_at` ISO-timestamp, `expires_at` ISO-timestamp nullable. |
| FR-06   | `MemoryRecord` Zod schema wrapping companion + child_profile + memory_snippets (the at-rest record stored by the mobile client).                           |
| FR-07   | `KidSafeRequest` Zod schema per architecture.md §5: `session_id` uuid, `bearer_hash` string, `audio_chunk` `z.instanceof(Uint8Array)` (cross-env binary), `audio_format` enum, `memory_envelope` object (Companion, ChildProfile.partial(), MemorySnippet[] max 64), `activity_mode` enum, `client_caps` object. |
| FR-08   | `validateMemoryEnvelopeSize(snippets: MemorySnippet[])` helper: returns `true` if ≤ 64 entries AND serialised JSON ≤ 32 KB; otherwise `false`. Exported as a utility alongside the schema. |
| FR-09   | `KidSafeResponse` exported as a Zod discriminated union on `type` field, covering four event shapes: `token`, `cue`, `refusal`, `error`.                  |
| FR-10   | Five provider interfaces exported as TypeScript `interface`: `LLMProvider`, `STTProvider`, `TTSProvider`, `VisionProvider`, `ModerationProvider`. Interfaces are compile-time only — no Zod schema wraps them. |
| FR-11   | Single barrel `src/index.ts` re-exports all schemas, inferred types, interfaces, and the size-cap helper. Consumers see a flat namespace.                   |
| FR-12   | Package builds cleanly with `tsc` (existing `tsconfig.json`); `dist/index.js` + `dist/index.d.ts` are produced.                                           |
| FR-13   | No `import` of `openai`, `better-sqlite3`, `expo-sqlite`, any analytics SDK, or any Node-only built-in (`fs`, `net`, `crypto` module) in any `src/**` file. |

### P2 — Should ship in this feature

| ID      | Requirement                                                                                                |
|---------|------------------------------------------------------------------------------------------------------------|
| FR-14   | JSDoc comment block on every exported schema, interface, and helper explaining its domain purpose.         |
| FR-15   | Vitest test suite under `src/__tests__/` with parse-success and parse-failure cases for each schema.       |
| FR-16   | A `test` script in `package.json` (`vitest --run`) and `vitest` added to `devDependencies`.               |

### P3 — Nice-to-have (defer if time-constrained)

| ID      | Requirement                                                                                                 |
|---------|-------------------------------------------------------------------------------------------------------------|
| FR-17   | Branded UUID type (`type UuidV7 = string & { _brand: "UuidV7" }`) used for `id` fields.                    |
| FR-18   | Per-domain subpath exports via `package.json#exports` map (e.g., `"./memory"`, `"./providers"`).            |

---

## 6. Non-Functional Requirements

| ID      | Requirement                                                                                        |
|---------|----------------------------------------------------------------------------------------------------|
| NFR-01  | Zero runtime deps beyond `zod ^4.4.3` (already in `package.json`).                                |
| NFR-02  | No side effects at import time — no `console.log`, no env reads, no module-level I/O.              |
| NFR-03  | TypeScript strict mode (`"strict": true` in tsconfig.json — already set).                         |
| NFR-04  | `tsc --noEmit` exits 0 before any PR merges.                                                       |
| NFR-05  | AP-12 compliance: `pnpm why mixpanel && pnpm why amplitude && pnpm why firebase` all exit non-zero. |
| NFR-06  | No `z.instanceof(Buffer)` — use `z.instanceof(Uint8Array)` for the `audio_chunk` field to avoid Node-only `Buffer` breaking the Expo runtime. |
| NFR-07  | Package is a workspace-local dep only; no `npm publish` step needed.                               |

---

## 7. Open Questions — Resolved

### OQ-01: Should `RefusalReason` and refusal-copy strings be co-located or split?

**Decision:** **Split.** `RefusalReason` enum lives here in `shared-types`. Kid-redirect copy strings (the actual text the companion says) are owned by `apps/gateway`. This matches architecture.md §5 boundary table: *"Refusal taxonomy + kid-redirect copy: gateway owns; shared-types owns enum."* The mobile client only needs the enum to branch its rendering logic; it renders the copy it receives from the gateway SSE event, not from a local string table.

### OQ-02: What is the exported surface — barrel `index.ts` or per-domain entry points?

**Decision:** **Single barrel `index.ts` for v0.1.** Per-domain subpath exports (`"./memory"`, `"./providers"`) are deferred to P3 and only warranted if consumers start taking on measurable bundle overhead. For a monorepo PoC with two consumers (mobile and gateway), a flat barrel is simplest and prevents import-path drift across the codebase.

### OQ-03: `zod ^4.4.3` (package.json) vs. `zod ^3.23` (architecture.md §3) — which to use?

**Decision:** **Use installed `zod ^4.4.3`.** The package.json is the authoritative lockfile artifact; the architecture.md §3 `^3.23` reference is informative (documenting intent at authoring time). Zod 4 is a major version with API differences: notably `z.string().uuid()` and `z.number().int()` syntax is largely unchanged, but some refinement APIs differ. **Deliberate deviation from architecture.md §5 example syntax:** the example uses `z.instanceof(Buffer)` which is Node-only. This feature uses `z.instanceof(Uint8Array)` for cross-environment safety (Expo runtime does not expose `Buffer` as a global). This deviation is intentional and documented (see NFR-06).

### OQ-04: Mirror architecture.md §5/§6 shapes faithfully or allow restructuring?

**Decision:** **Mirror faithfully as the default.** The architecture.md §5/§6 field names, types, and constraints are treated as authoritative unless a conflict arises (the only confirmed conflict is `z.instanceof(Buffer)` → `z.instanceof(Uint8Array)` per OQ-03). Any additional restructuring is surfaced as a finding in `intent.md § Reviewer Findings` rather than silently adopted.

---

## 8. Acceptance Criteria

| ID    | Criterion                                                                                                              | Test / Verification                                    |
|-------|------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------|
| AC-01 | All 8 schemas (`RefusalReason`, `AnimationCue`, `Companion`, `ChildProfile`, `MemorySnippet`, `MemoryRecord`, `KidSafeRequest`, `KidSafeResponse`) are exported from the barrel. | `grep "export" dist/index.d.ts` covers all names      |
| AC-02 | All 5 provider interfaces are exported from the barrel.                                                                | `grep "interface" dist/index.d.ts` covers all names   |
| AC-03 | `validateMemoryEnvelopeSize` is exported and rejects arrays >64 items or >32 KB.                                       | Vitest `memory.test.ts` case                           |
| AC-04 | `KidSafeResponse` correctly narrows by `type` discriminant.                                                            | Vitest `sse-response.test.ts` discriminated-union case |
| AC-05 | `KidSafeRequest.audio_chunk` is typed as `Uint8Array` not `Buffer`.                                                   | `tsc --noEmit` passes; test parses a `new Uint8Array()` |
| AC-06 | `ChildProfile.birthday` has no `year` field.                                                                           | Schema inspection + Vitest negative test               |
| AC-07 | `memory_snippets` max 64 enforced by Zod.                                                                              | Vitest parse-failure test with 65-element array        |
| AC-08 | `tsc --noEmit` exits 0 in `packages/shared-types`.                                                                     | CI typecheck step                                      |
| AC-09 | `vitest --run` exits 0 (all tests pass).                                                                               | CI test step                                           |
| AC-10 | `pnpm build` (running `tsc`) produces `dist/index.js` + `dist/index.d.ts`.                                            | CI build step; file presence check                     |
| AC-11 | `src/**` contains zero imports of `openai`, `fs`, `net`, `crypto`, `better-sqlite3`, analytics SDKs.                  | `grep -r "from 'openai'" src/` exits non-zero           |
| AC-12 | No `z.instanceof(Buffer)` appears anywhere in `src/**`.                                                                | `grep -r "instanceof(Buffer)" src/` exits non-zero     |
