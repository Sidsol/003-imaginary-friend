# Research: 001 · shared-types-schemas-and-providers

<!-- CRISPY Phase: RESEARCH → produces research.md -->
<!-- BLIND to spec.md — all findings come from direct codebase inspection of D:\Repos\imaginary-friend\ -->

| Field       | Value                                               |
|-------------|-----------------------------------------------------|
| **Feature** | 001 · shared-types-schemas-and-providers            |
| **Project** | 003-imaginary-friend                                |
| **Date**    | 2026-05-10                                          |
| **Target**  | `D:\Repos\imaginary-friend\` (initial commit `2912093`) |

---

## 1. Workspace Topology

### Repository root

```
D:\Repos\imaginary-friend\
├── apps/
│   ├── gateway/       (imaginary-friend-gateway)
│   └── mobile/        (imaginary-friend-mobile)
├── packages/
│   └── shared-types/  (imaginary-friend-shared-types)  ← TOUCH ZONE
├── node_modules/
├── package.json       (root — turbo orchestrator)
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── turbo.json
└── .env               (gitignored)
```

**pnpm-workspace.yaml:**
```yaml
packages:
  - 'apps/*'
  - 'packages/*'
```

**Root `package.json` scripts:**
```json
"build":     "turbo run build",
"dev":       "turbo run dev",
"lint":      "turbo run lint",
"test":      "turbo run test",
"typecheck": "turbo run typecheck"
```

**Root devDeps:** `turbo ^2.9.12`, `typescript 5.6`

---

## 2. Turbo Pipeline

**`turbo.json`:**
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

**Key implication:** `test` and `typecheck` tasks both `dependsOn: ["^build"]` — meaning `packages/shared-types` must have a working `build` script that produces `dist/**` **before** `apps/gateway` or `apps/mobile` can run their own tests or typecheck. The shared-types build is a Turbo critical-path blocker.

---

## 3. `packages/shared-types` — Current State

### `package.json`

```json
{
  "name": "imaginary-friend-shared-types",
  "version": "0.1.0",
  "private": true,
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "scripts": {
    "build":     "tsc",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": {
    "zod": "^4.4.3"
  },
  "devDependencies": {
    "typescript": "5.6"
  }
}
```

**Findings:**
- No `test` script. Adding `vitest` and a `test` script is required for the Turbo `test` pipeline task to be satisfiable.
- No `@types/node` devDep. Since `tsconfig` uses `NodeNext` module resolution, `@types/node` may be needed if any schema file uses Node global types (e.g., `Buffer` in `z.instanceof(Buffer)`). However, the goal is to avoid Node-only types for cross-environment compat.
- `main` + `types` fields point at `dist/` — correctly set up for a TypeScript build output.
- No `exports` map. This means NodeNext-aware consumers resolve via `main`/`types`; per-domain subpath imports (e.g., `"imaginary-friend-shared-types/memory"`) are **not** supported yet.

### `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "declaration": true,
    "outDir": "dist",
    "rootDir": "src",
    "esmoduleinterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true
  },
  "include": ["src"]
}
```

**Findings:**
- `module: "NodeNext"` + `moduleResolution: "NodeNext"` — all internal imports within `src/` must use explicit `.js` extension (e.g., `import { AnimationCue } from "./animation-cue.js"`). This is a **NodeNext pitfall**: TypeScript emits `.js` at build time but source files reference `.ts`; for internal imports you write `.js` extensions in the source files — TypeScript resolves them to the `.ts` counterpart at compile time. If the feature skips this, `tsc` will fail at build time with `Cannot find module` errors.
- `declaration: true` — `.d.ts` files will be emitted alongside `.js` in `dist/`. Correct.
- `outDir: "dist"` — Turbo `outputs: ["dist/**"]` matches. Correct.
- No `declarationMap` — omitted is fine for a workspace dep (no source-level debugging needed).
- `esModuleInterop: true` — allows default imports from CommonJS modules; relevant if any future dep is CJS.

### `src/index.ts` (stub)

```ts
// CRISPY scaffold stub. Real schemas land in Phase 4 features.
export {};
```

This is a valid stub. The `export {}` prevents TypeScript from treating the file as a script-mode file (important in strict mode). No schemas, no types, no interfaces exist yet.

---

## 4. Installed Zod Version

**Resolved version:** `4.4.3` (exact, locked in `pnpm-lock.yaml`).

### Zod 4 API deltas vs. Zod 3 (relevant to schema authoring)

**`z.string().uuid()` → DEPRECATED in v4**
In Zod 4, UUID validation has been promoted to a top-level format type. The correct Zod 4 syntax is `z.uuid()` (returns a `ZodUUID`, a `ZodStringFormat` subtype). The old `z.string().uuid()` still works at runtime (via a compatibility shim) but emits a TypeScript deprecation warning. All `id` fields that must be UUIDs should use `z.uuid()` directly.

**`z.number().int()` → LEGACY in v4**
Zod 4 promotes `z.int()` as the canonical integer schema. The old `z.number().int()` chain is explicitly marked "legacy — it will never be removed but a better alternative exists." For `delay_ms` and other integer fields, prefer `z.int()` directly.

**`z.discriminatedUnion()` — available, same signature**
`discriminatedUnion(discriminator: string, options: Types[])` is available with the same call signature as Zod 3.

**`z.instanceof()` — available, same surface**
Exported as `_instanceof` internally but exposed on the `z` namespace as `z.instanceof`. The call `z.instanceof(Uint8Array)` is valid in Zod 4.

**`z.enum()` — same API**
`z.enum(["a", "b"])` is unchanged.

**`z.object().partial()` — same API**
`.partial()` is available on `ZodObject` in Zod 4.

**`z.array().max(n)` — same API**
`.max(n)` refinement is available on `ZodArray` in Zod 4.

**Default values:** `.default(value)` is available, same API.

**`z.nullable()` — same API**

**Risk summary:** The biggest Zod 3→4 API delta for this feature is:
- Replace `z.string().uuid()` with `z.uuid()` (deprecation, not a break).
- Replace `z.number().int()` with `z.int()` (legacy, not a break, but prefer the v4 idiom).
- The `z.instanceof(Buffer)` in the architecture.md §5 example would work in Node but `Buffer` is not available in React Native / Expo environments. Use `z.instanceof(Uint8Array)` instead.

---

## 5. Consumer Packages

### `apps/gateway` — potential consumer

**Key facts:**
- `package.json` lists `zod ^4.4.3` as a direct dep.
- Has `vitest ^4.1.5` and `@types/node ^25.6.2` as devDeps.
- Module system: `tsc + tsup` (`tsconfig.json` at `apps/gateway`).
- The stub `src/index.ts` imports `{ z } from "zod"` directly — it will eventually import from `imaginary-friend-shared-types` once schemas land.
- No workspace dep on `imaginary-friend-shared-types` observed yet in `apps/gateway/package.json`. This is expected — the dep will be added in a later feature when the gateway actually uses the schemas.

### `apps/mobile` — potential consumer

**Key facts:**
- `package.json` lists `zod ^4.4.3` as a direct dep.
- TypeScript `~5.9.2` (the Expo SDK 54 template default, per architecture.md note).
- No `imaginary-friend-shared-types` workspace dep yet.
- Expo / React Native runtime: **`Buffer` is not a global**. The `z.instanceof(Buffer)` syntax used in the architecture.md §5 code example would throw at runtime when called from the Expo bundle. This is a confirmed cross-environment issue requiring `Uint8Array` substitution.

---

## 6. Absence of Existing Schemas / Interfaces

Confirmed via `src/index.ts` inspection: **zero schemas, zero interfaces, zero types** exist in the package today. The touch zone is a clean slate. No migration or refactoring risk.

---

## 7. NodeNext Import Extension Gotcha

With `"module": "NodeNext"`, **all intra-package imports must end in `.js`** even though the source files are `.ts`. Example: in `src/index.ts`, importing from `src/animation-cue.ts` must be written as:

```ts
export * from "./animation-cue.js";
```

TypeScript resolves this to `./animation-cue.ts` at compile time and emits `./animation-cue.js` at runtime. Omitting the `.js` extension causes a build error under NodeNext resolution. This is a common source of confusion and a likely first-time mistake.

---

## 8. Missing `test` Script + `vitest` Dev-Dep

The current `package.json` has no `test` script and no `vitest` in devDependencies. The Turbo `test` pipeline task for `packages/shared-types` will silently succeed (no output) but only if Turbo treats a missing `test` script as a no-op. To positively validate schemas at the unit level, the feature must:

1. Add `"vitest": "^2"` (or align with gateway's `^4.1.5`) to `devDependencies`.
2. Add `"test": "vitest --run"` to `scripts`.

Note: gateway uses `vitest ^4.1.5`. Using `vitest ^2` or `^4` in shared-types is compatible — they are independent packages. The feature brief says `vitest ^2` but the already-installed version in gateway is `^4.1.5`. Aligning to `^2` is safe and satisfies the minimum requirement; aligning to `^4` is equally valid and matches the workspace's existing vitest major.

---

## 9. Risks

| ID    | Risk                                                                                              | Severity | Mitigation                                                        |
|-------|---------------------------------------------------------------------------------------------------|----------|-------------------------------------------------------------------|
| R-01  | `z.instanceof(Buffer)` used per architecture.md §5 example breaks Expo runtime.                  | HIGH     | Use `z.instanceof(Uint8Array)` — documented deviation.            |
| R-02  | NodeNext `.js` extension on intra-package imports omitted → `tsc` build fails.                   | HIGH     | Enforce `.js` suffix on all `export * from` and `import` statements in `src/`. |
| R-03  | `z.string().uuid()` deprecated in Zod 4 → TypeScript deprecation warnings in downstream.        | MEDIUM   | Use `z.uuid()` directly per Zod 4 idiom.                          |
| R-04  | `z.number().int()` marked legacy in Zod 4 → sub-optimal API usage.                              | LOW      | Use `z.int()` directly.                                           |
| R-05  | No `test` script in `package.json` → Turbo test pipeline no-ops silently.                       | MEDIUM   | Add `vitest` devDep + `test` script.                               |
| R-06  | No `exports` map → per-domain subpath imports impossible.                                         | LOW      | Accepted at v0.1; barrel-only export is the documented strategy.  |
| R-07  | Gateway + mobile both have `zod ^4.4.3` as direct deps → potential duplicate schema parse costs. | LOW      | Acceptable at PoC scale; pnpm deduplication minimises at install time. |
| R-08  | `vitest` version mismatch (brief says `^2`, gateway has `^4.1.5`) → workspace inconsistency.    | LOW      | Use `^2` as spec'd; gateway's `^4` is independently installed.    |

---

## 10. Summary of Findings

1. The touch zone (`packages/shared-types/`) is a clean stub with no existing schemas.
2. Zod **4.4.3** is installed and ready. The Zod 4 classic API is the target.
3. The most critical Zod 4 delta is the `z.string().uuid()` deprecation (use `z.uuid()`) and the `Buffer` cross-env issue (use `Uint8Array`).
4. NodeNext module resolution requires explicit `.js` extensions on all intra-package imports.
5. A `test` script and `vitest` devDep are missing and must be added.
6. `apps/gateway` and `apps/mobile` are scaffolded stubs with no workspace dep on `shared-types` yet — adding the dep is a consumer-side concern handled in later features.
7. Turbo `outputs: ["dist/**"]` aligns with `tsconfig.json`'s `outDir: "dist"` — no config change needed for caching.
