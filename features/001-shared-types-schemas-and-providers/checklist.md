# Pre-Flight Checklist: 001 · shared-types-schemas-and-providers

<!-- CRISPY Phase: YIELD → produces checklist.md -->

| Field        | Value                                                    |
|--------------|----------------------------------------------------------|
| **Feature**  | 001 · shared-types-schemas-and-providers                 |
| **Project**  | 003-imaginary-friend                                     |
| **Date**     | 2026-05-10                                               |
| **Status**   | Ready                                                    |

---

## 1. Artifact Completeness

| Artifact                               | Path                                                        | Present |
|----------------------------------------|-------------------------------------------------------------|---------|
| `spec.md`                              | `features/001-.../spec.md`                                  | ✅      |
| `CONTEXT.md` (ubiquitous language)     | `features/001-.../CONTEXT.md`                               | ✅      |
| `research.md`                          | `features/001-.../research.md`                              | ✅      |
| `CONTEXT.research-vocabulary.md`       | `features/001-.../CONTEXT.research-vocabulary.md`           | ✅      |
| `intent.md`                            | `features/001-.../intent.md`                                | ✅      |
| `outline.md`                           | `features/001-.../outline.md`                               | ✅      |
| `plan.md`                              | `features/001-.../plan.md`                                  | ✅      |
| `tasks.md`                             | `features/001-.../tasks.md`                                 | ✅      |
| `checklist.md`                         | `features/001-.../checklist.md`                             | ✅      |
| `implementation-manifest.yaml`         | `features/001-.../implementation-manifest.yaml`             | ✅      |
| `review-gates.yaml`                    | `features/001-.../review-gates.yaml`                        | ✅      |

---

## 2. Scope Confinement Check

| Check                                                                    | Status |
|--------------------------------------------------------------------------|--------|
| Touch zone is ONLY `packages/shared-types/**`                            | ✅     |
| No changes proposed to `apps/gateway/**`                                 | ✅     |
| No changes proposed to `apps/mobile/**`                                  | ✅     |
| No new tech stack decisions made (architecture.md is authoritative)      | ✅     |
| No concrete `OpenAI*Provider` implementations proposed                   | ✅     |
| No HTTP/SSE wiring proposed                                              | ✅     |
| No mobile UI code proposed                                               | ✅     |
| No persistence helpers (expo-sqlite, better-sqlite3) proposed            | ✅     |

---

## 3. Dependency Integrity

| Check                                                                    | Status |
|--------------------------------------------------------------------------|--------|
| Runtime deps: only `zod ^4.4.3` (already in package.json)               | ✅     |
| Dev deps to add: only `vitest ^2.0.0`                                    | ✅     |
| No `openai` in proposed `src/**` files                                   | ✅     |
| No `Buffer` / `z.instanceof(Buffer)` in proposed `src/**` files          | ✅     |
| No analytics SDK (`mixpanel`, `amplitude`, `firebase`, `segment`) imports | ✅     |
| No `fs`, `net`, `crypto` (Node built-ins) imported in `src/**`           | ✅     |
| AP-12 compliance confirmed in plan                                       | ✅     |

---

## 4. Zod 4 API Compliance

| Check                                                                    | Status |
|--------------------------------------------------------------------------|--------|
| UUID fields use `z.uuid()` (not deprecated `z.string().uuid()`)          | ✅     |
| Integer fields use `z.int()` (not legacy `z.number().int()`)             | ✅     |
| `audio_chunk` uses `z.instanceof(Uint8Array)` (not `z.instanceof(Buffer)`) | ✅   |
| Deviation from architecture.md §5 documented inline in turn-envelope.ts  | ✅     |

---

## 5. NodeNext Module Resolution

| Check                                                                    | Status |
|--------------------------------------------------------------------------|--------|
| All intra-package imports use `.js` extension                            | ✅ (documented in plan.md and tasks.md) |
| `src/index.ts` barrel uses `export * from "./foo.js"` pattern            | ✅     |

---

## 6. Slice Validation

| Slice | Name                           | Checkpoint tests     | Blocker count |
|-------|--------------------------------|----------------------|---------------|
| 1     | primitives-and-refusal-and-cue | typecheck, vitest, build | 0         |
| 2     | memory-domain                  | typecheck, vitest, build | 0         |
| 3     | turn-envelope-and-sse          | typecheck, vitest, build | 0         |
| 4     | provider-interfaces-and-barrel | typecheck, vitest, build, package-builds-cleanly | 0 |

---

## 7. Review Gate Status

| Gate         | Status   | Findings (H/M/L)   |
|--------------|----------|--------------------|
| Intent review  | ✅ Passed | 0 high / 2 medium / 3 low |
| Plan review    | ✅ Passed | 0 high / 2 medium / 2 low |

**Total blockers:** 0  
**Ready to implement:** ✅ YES

---

## 8. Open Questions Resolved

| OQ   | Decision                                                              |
|------|-----------------------------------------------------------------------|
| OQ-01 | `RefusalReason` enum here; kid-redirect copy strings in gateway      |
| OQ-02 | Single barrel `index.ts`; per-domain subpath exports deferred (P3)   |
| OQ-03 | Use `zod ^4.4.3` (installed); `Uint8Array` replaces `Buffer`         |
| OQ-04 | Mirror architecture §5/§6 faithfully; Buffer→Uint8Array is the only deviation |
