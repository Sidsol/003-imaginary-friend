# Intent: 001 · shared-types-schemas-and-providers

<!-- CRISPY Phase: INTENT → produces intent.md -->
<!-- Reads: spec.md + research.md + architecture.md + vision.md -->

| Field        | Value                                                    |
|--------------|----------------------------------------------------------|
| **Feature**  | 001 · shared-types-schemas-and-providers                 |
| **Project**  | 003-imaginary-friend                                     |
| **Date**     | 2026-05-10                                               |
| **Status**   | Draft                                                    |
| **Reviewer** | CRISPY autopilot (self-review, compressed gate)          |

---

## 1. Architectural Direction

This feature implements the **leaf package** of the monorepo dependency graph. It owns zero runtime logic (no HTTP routes, no database access, no provider API calls) and provides two things:

1. **Zod schema layer** — runtime-validated, TypeScript-inferred types for all domain shapes. Every schema is a pure value with no side effects.
2. **Provider interface layer** — compile-time TypeScript interfaces for the five AI provider abstractions. Pure types; no Zod wrapper needed because provider contracts are enforced at the class-implementation site in `apps/gateway`, not at the API boundary.

### Single-layer philosophy

The package does **not** split into a "zod layer" and a "TypeScript layer". Both live together — schemas and interfaces — in a single package that the barrel re-exports. The design rationale is that a monorepo with two consumers (mobile and gateway) has no bundle-size pressure sufficient to justify the added complexity of separate entry points.

### No runtime deps beyond zod

Per architecture.md {#tech-stack} "Validation" row and the AP-12 anti-pattern, `imaginary-friend-shared-types` must have exactly one runtime dependency: `zod ^4.4.3`. Any Node-only built-in, any analytics SDK, and the `openai` package are prohibited. This is also the primary cross-environment constraint: the package must be parseable by both the Node 22 gateway and the Expo / React Native mobile client.

### NodeNext + workspace consumers

The package uses `module: NodeNext` / `moduleResolution: NodeNext` (per existing `tsconfig.json`). This is appropriate for a gateway-facing package on Node 22. For the mobile consumer, this works because Expo's Metro bundler resolves the package through its `main` + `types` fields (not through the NodeNext module resolution algorithm). No dual ESM/CJS output is needed.

### Architecture anchors honoured

| Architecture anchor | Implication for this feature |
|--------------------|------------------------------|
| {#tech-stack} Validation row | Zod 4.4.3, single `imaginary-friend-shared-types` package |
| {#tech-stack} Provider abstraction row | Five `*Provider` interfaces live here; concrete classes in gateway |
| {#service-boundaries} Request envelope | `KidSafeRequest` mirrors architecture §5 exactly (with Buffer→Uint8Array deviation) |
| {#service-boundaries} Animation cue protocol | `AnimationCue` mirrors architecture §5 exactly |
| {#service-boundaries} Responsibilities table | Refusal enum here; copy strings in gateway |
| {#data-model} §6.1 Mobile durable memory | `Companion`, `ChildProfile`, `MemorySnippet`, `MemoryRecord` mirror architecture §6.1 |
| {#data-model} §6.2 Audit log | `RefusalReason` enum covers all values referenced in §6.2 |
| {#anti-patterns} AP-12 | Zero analytics SDK imports — enforced by the "no runtime deps beyond zod" rule |

---

## 2. Affected Repos

| Repo                    | Package                        | Change type                               |
|-------------------------|--------------------------------|-------------------------------------------|
| `imaginary-friend`      | `packages/shared-types`        | **New files** under `src/`; `package.json` script + devDep update |

No other repos or packages are touched by this feature.

---

## 3. Implementation Strategy

### File layout (decided)

```
packages/shared-types/
  src/
    index.ts                    ← barrel (replaces stub)
    primitives.ts               ← RefusalReason enum, UUID/timestamp type helpers
    animation-cue.ts            ← AnimationCue schema
    memory.ts                   ← Companion, ChildProfile, MemorySnippet, MemoryRecord,
                                   validateMemoryEnvelopeSize helper
    turn-envelope.ts            ← KidSafeRequest schema
    sse-response.ts             ← KidSafeResponse discriminated union
    providers/
      llm.ts                    ← LLMProvider interface
      stt.ts                    ← STTProvider interface
      tts.ts                    ← TTSProvider interface
      vision.ts                 ← VisionProvider interface
      moderation.ts             ← ModerationProvider interface
      index.ts                  ← sub-barrel re-export
    __tests__/
      primitives.test.ts
      animation-cue.test.ts
      memory.test.ts
      turn-envelope.test.ts
      sse-response.test.ts
      providers.type-test.ts    ← TypeScript-level compile test; no runtime assertions
```

### Key schema decisions

**`audio_chunk`:** `z.instanceof(Uint8Array)` — deliberate deviation from architecture §5 `z.instanceof(Buffer)`. Buffer is not a global in the Expo / React Native runtime. Both `Buffer` and `Uint8Array` satisfy the type contract at the gateway (Node 22), and `Uint8Array` satisfies it in Expo. This is the correct cross-environment choice.

**UUID fields:** Use `z.uuid()` (Zod 4 top-level function) instead of the deprecated `z.string().uuid()`. Produces a `ZodUUID` (subtype of `ZodStringFormat`) that is still a string at the TypeScript level.

**Integer fields (`delay_ms`):** Use `z.int().min(0).max(2000)` (Zod 4 `z.int()` top-level) instead of the legacy `z.number().int().min(0).max(2000)`.

**`ChildProfile.birthday`:** Object with `month` (1-12) and `day` (1-31) — never a `year` field. Enforced by Zod object schema.

**`memory_snippets` size cap:** `z.array(MemorySnippet).max(64)` handles the count cap in the Zod schema. The 32 KB serialised cap cannot be enforced by Zod alone and requires the `validateMemoryEnvelopeSize()` helper function.

**`KidSafeResponse`:** `z.discriminatedUnion("type", [...])` with four members: `{ type: "token", delta: string }`, `{ type: "cue", ... AnimationCue fields }`, `{ type: "refusal", refusal_reason: RefusalReason, copy: string }`, `{ type: "error", code: string, message: string }`.

**Provider interfaces:** Plain TypeScript `interface` declarations — no Zod schema. The interface shapes are intentionally minimal (each describes the essential async method signature). Concrete classes in `apps/gateway` will implement them.

### `package.json` changes needed

Add:
```json
"devDependencies": {
  "vitest": "^2.0.0",
  "@types/node": "^20.0.0"   // needed only if any src file references Node types; prefer omitting
}
```
Add `"test": "vitest --run"` to scripts.

Note: `@types/node` is **not** needed if we use `Uint8Array` (a DOM standard type) instead of `Buffer`. Confirm during slice 1 implementation.

---

## 4. Dependency Graph

```
packages/shared-types    (this feature — zero runtime deps beyond zod)
       ↑
apps/gateway             (future consumer — adds workspace dep in feature 003)
       ↑
apps/mobile              (future consumer — adds workspace dep in feature 002+)
```

The shared-types package has **no upstream workspace dependencies**. It is the dependency root.

---

## 5. Risks and Mitigations

| Risk | Severity | Mitigation |
|------|----------|------------|
| NodeNext `.js` extension omissions cause `tsc` build failure | HIGH | Enforce `.js` suffix on all intra-package imports; validate in CI typecheck |
| `z.instanceof(Buffer)` breaks Expo runtime | HIGH | Use `z.instanceof(Uint8Array)` — documented deviation |
| Zod 4 deprecated APIs (`z.string().uuid()`, `z.number().int()`) used by mistake | MEDIUM | Use Zod 4 canonical APIs (`z.uuid()`, `z.int()`) in all schemas |
| Missing `test` script means Turbo test no-ops | MEDIUM | Add `vitest` + `test` script in `package.json` |
| `validateMemoryEnvelopeSize` serialises snippets — slow in hot path | LOW | This helper is called pre-send on the client, not in the streaming hot path; perf is not a concern |
| AP-12 analytics SDK leakage | LOW | Only `zod` in runtime deps; CI grep gate is the backstop |

---

## 6. Reviewer Findings

*(Self-review, compressed two-stage gate — autopilot mode)*

### High

*(none)*

### Medium

- **RF-M-01 — Zod 4 API deprecation risk in implementation.** The architecture.md §5 example uses `z.string().uuid()` and `z.number().int()`. Research confirms these are deprecated/legacy in Zod 4.4.3. The implementation plan.md and tasks.md must explicitly call out using `z.uuid()` and `z.int()` to prevent a developer following the architecture example verbatim from producing deprecated code. **Action:** plan.md and tasks.md will call out the correct Zod 4 idioms in task descriptions.

- **RF-M-02 — NodeNext extension requirement is a first-time footgun.** Developers unfamiliar with NodeNext module resolution will write `import { X } from "./animation-cue"` (no extension) and get a `tsc` error. **Action:** plan.md notes that all intra-package imports must use `.js` extension; tasks.md flags this per slice.

### Low

- **RF-L-01 — `vitest` version mismatch between spec (^2) and gateway (^4.1.5).** Minor inconsistency in the workspace. The spec says `^2`; gateway has `^4.1.5`. Either is fine at runtime. **Decision:** use `^2` as specified in the feature brief to avoid over-pinning; can be upgraded in a workspace-wide version bump later.

- **RF-L-02 — `ChildProfile.birthday` month/day validation edge cases.** `month` range 1-12 and `day` range 1-31 are validated, but February 31 would parse as valid. This is acceptable for a PoC — the birthday is a conversational affordance, not a date-arithmetic input. No further calendar validation needed at this stage.

- **RF-L-03 — Provider interface minimal surface.** The provider interfaces are intentionally minimal (one or two methods). Future features adding new provider capabilities (e.g., `STTProvider.transcribeStream`) will need to update the interfaces. This is expected and acceptable — the interface is a contract at feature-001 scope only.
