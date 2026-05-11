# Research Vocabulary: Feature 001

<!-- CRISPY Phase: RESEARCH → produces CONTEXT.research-vocabulary.md -->
<!-- Terms discovered in the codebase at D:\Repos\imaginary-friend\ with file/line evidence. -->

| Field       | Value                                               |
|-------------|-----------------------------------------------------|
| **Feature** | 001 · shared-types-schemas-and-providers            |
| **Project** | 003-imaginary-friend                                |
| **Date**    | 2026-05-10                                          |

---

## Terms Found in Codebase

| Term                              | File / Location                                                     | Evidence                                                                            |
|-----------------------------------|---------------------------------------------------------------------|-------------------------------------------------------------------------------------|
| `imaginary-friend-shared-types`   | `packages/shared-types/package.json` line 2                        | `"name": "imaginary-friend-shared-types"`                                           |
| `imaginary-friend-gateway`        | `apps/gateway/package.json` line 2                                  | `"name": "imaginary-friend-gateway"`                                                |
| `imaginary-friend-mobile`         | `apps/mobile/package.json` line 2                                   | `"name": "imaginary-friend-mobile"`                                                 |
| `zod`                             | `packages/shared-types/package.json` line 16                       | `"zod": "^4.4.3"`                                                                   |
| `zod` (version 4.4.3)             | `packages/shared-types/node_modules/zod/package.json`              | `"version": "4.4.3"`                                                                |
| `dist/index.js`                   | `packages/shared-types/package.json` line 7                        | `"main": "dist/index.js"`                                                           |
| `dist/index.d.ts`                 | `packages/shared-types/package.json` line 8                        | `"types": "dist/index.d.ts"`                                                        |
| `export {};`                      | `packages/shared-types/src/index.ts` line 2                        | Stub barrel — no real exports yet                                                   |
| `NodeNext`                        | `packages/shared-types/tsconfig.json` line 5-6                     | `"module": "NodeNext"`, `"moduleResolution": "NodeNext"`                            |
| `ES2022`                          | `packages/shared-types/tsconfig.json` line 4                       | `"target": "ES2022"`                                                                |
| `declaration: true`               | `packages/shared-types/tsconfig.json` line 8                       | Enables `.d.ts` emission                                                            |
| `outDir: "dist"`                  | `packages/shared-types/tsconfig.json` line 9                       | Build output directory                                                              |
| `HealthResponse`                  | `apps/gateway/src/index.ts` line 6                                 | `const HealthResponse = z.object(...)` — stub Zod usage in gateway                 |
| `imaginary-friend`                | Root `package.json` line 2                                         | `"name": "imaginary-friend"` — monorepo root                                       |
| `turbo run build`                 | Root `package.json` scripts line 8                                 | Turborepo orchestration                                                             |
| `turbo run test`                  | Root `package.json` scripts line 11                                | Test orchestration — shared-types needs `test` script                               |
| `outputs: ["dist/**"]`            | `turbo.json` — `build.outputs`                                     | Turbo caches `dist/` directory; aligns with tsconfig `outDir`                      |
| `dependsOn: ["^build"]`           | `turbo.json` — `test.dependsOn`, `typecheck.dependsOn`             | Downstream packages must build shared-types first                                   |
| `vitest ^4.1.5`                   | `apps/gateway/package.json` devDependencies                        | Vitest available in workspace at this major version                                 |
| `@types/node ^25.6.2`             | `apps/gateway/package.json` devDependencies                        | Node types available in gateway; not yet in shared-types                            |
| `fastify-sse-v2`                  | `apps/gateway/package.json` dependencies                           | SSE plugin (unscoped) — future consumer of `KidSafeResponse` SSE event types       |
| `zod ^4.4.3` (gateway)            | `apps/gateway/package.json` dependencies line 28                   | Gateway also depends directly on Zod 4                                              |
| `zod ^4.4.3` (mobile)             | `apps/mobile/package.json` dependencies line 29                    | Mobile also depends directly on Zod 4                                              |
| `typescript ~5.9.2`               | `apps/mobile/package.json` devDependencies                         | Mobile uses TS 5.9 (Expo SDK 54 template default); shared-types uses TS 5.6        |
| `pnpm-workspace.yaml`             | `D:\Repos\imaginary-friend\pnpm-workspace.yaml`                    | `packages: ['apps/*', 'packages/*']`                                                |
| `z.uuid()`                        | Zod v4 API (`v4/classic/schemas.d.ts`)                             | Top-level UUID function; `z.string().uuid()` is deprecated                          |
| `z.int()`                         | Zod v4 API (`v4/classic/schemas.d.ts`)                             | Top-level integer function; `z.number().int()` is legacy                            |
| `z.discriminatedUnion()`          | Zod v4 API (`v4/classic/schemas.d.ts`)                             | Same signature as Zod 3; used for `KidSafeResponse` event union                     |
| `z.instanceof()`                  | Zod v4 API (`v4/classic/schemas.d.ts`)                             | Available; exported as `_instanceof` internally                                     |
| `Buffer` (absent)                 | React Native / Expo runtime                                        | `Buffer` is NOT a global in the Expo bundle; `Uint8Array` must be used instead      |
| `2912093`                         | `git log --oneline HEAD`                                           | Initial scaffold commit SHA on `main`                                               |
| `CRISPY scaffold stub`            | `packages/shared-types/src/index.ts` line 1                       | Comment confirming stub state                                                       |

---

## Absent Terms (notable gaps)

| Term                   | Expected location                        | Finding                                                               |
|------------------------|------------------------------------------|-----------------------------------------------------------------------|
| `KidSafeRequest`       | `packages/shared-types/src/`            | Absent — not yet implemented                                          |
| `KidSafeResponse`      | `packages/shared-types/src/`            | Absent — not yet implemented                                          |
| `AnimationCue`         | `packages/shared-types/src/`            | Absent — not yet implemented                                          |
| `RefusalReason`        | `packages/shared-types/src/`            | Absent — not yet implemented                                          |
| `MemorySnippet`        | `packages/shared-types/src/`            | Absent — not yet implemented                                          |
| `MemoryRecord`         | `packages/shared-types/src/`            | Absent — not yet implemented                                          |
| `Companion`            | `packages/shared-types/src/`            | Absent — not yet implemented                                          |
| `ChildProfile`         | `packages/shared-types/src/`            | Absent — not yet implemented                                          |
| `LLMProvider`          | `packages/shared-types/src/`            | Absent — not yet implemented                                          |
| `STTProvider`          | `packages/shared-types/src/`            | Absent — not yet implemented                                          |
| `TTSProvider`          | `packages/shared-types/src/`            | Absent — not yet implemented                                          |
| `VisionProvider`       | `packages/shared-types/src/`            | Absent — not yet implemented                                          |
| `ModerationProvider`   | `packages/shared-types/src/`            | Absent — not yet implemented                                          |
| `vitest`               | `packages/shared-types/package.json`    | Absent devDep — must be added                                         |
| `test` (script)        | `packages/shared-types/package.json`    | Absent script — must be added                                         |
| `exports` (map)        | `packages/shared-types/package.json`    | Absent — subpath exports deferred to P3                               |
