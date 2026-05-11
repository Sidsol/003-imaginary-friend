# Codebase Research: Gateway scaffold + shared-types surface

> ⚠️ **Blind Research**: Conducted without reading `spec.md` or `CONTEXT.md` in this feature folder. Sibling feature folders 001/002/004–012 were not opened.
> **Vocabulary sidecar**: See `CONTEXT.research-vocabulary.md` for codebase-discovered technical terms with file:line evidence.

**Researched**: 2026-05-10
**Area**: `apps/gateway` (Fastify scaffold) + `packages/shared-types` (consumed surface) + monorepo wiring
**Repo(s) scanned**: `D:\Repos\imaginary-friend` (1 monorepo)
**Inherited project context** (read, per orchestrator instruction): `architecture.md` §3 / §5 / §6.2 / §7; `domain-research.md` §4 Reference A; `scaffold-report.md` (F-2 closed status).

---

## 0. Zoom-Out Synthesis

The monorepo is a single git repo (`imaginary-friend`) with a flat `apps/*` + `packages/*` layout managed by **pnpm workspaces** + **Turborepo 2.9.12**. Three packages are present and have been scaffolded:

| Workspace path | Package name | Role at this point in the project |
|----------------|--------------|------------------------------------|
| `apps/gateway` | `imaginary-friend-gateway` | Fastify hello-world stub (`/health` only). All real route handlers, auth, audit log, rate-limit registration, and the kid-safe sandwich are unimplemented. Runtime deps installed and scaffold-report-F-2 closed (`fastify-sse-v2 4.2.2` is the actual installed package; the `@fastify/sse-v2` typo from the architecture has been resolved). |
| `apps/mobile` | `imaginary-friend-mobile` | Expo SDK 54 client (out of this research scope but inventoried). |
| `packages/shared-types` | `imaginary-friend-shared-types` | TypeScript-only zod-schemas + provider-interfaces package. Built; `dist/` exists with `.js` + `.d.ts`. Barrel-exports the schemas and provider interfaces this feature will consume (see §2). |

**Architectural shape relevant to this feature folder.** The gateway is a stateless streaming proxy in front of OpenAI. Auth, rate-limit, audit log, and observability are cross-cutting concerns that wrap every request. The codebase as-is contains:

- ✅ correct npm-installed dependencies for all five carry-over libraries (Fastify 5, fastify-sse-v2 4, @fastify/rate-limit 10, better-sqlite3 12, pino 10) — versions verified;
- ✅ a TypeScript build pipeline (`tsc --noEmit` typecheck passes, `tsup` for bundle output) wired in `apps/gateway/package.json`;
- ✅ a complete shared-types surface with `KidSafeRequest`, `KidSafeResponse`, `RefusalReason`, `MemoryRecord`, `AnimationCue`, all 5 provider interfaces, and a memory-envelope size validator;
- ⚠️ **no declared workspace dependency from the gateway to `imaginary-friend-shared-types`** — the gateway cannot `import { KidSafeRequest } from "imaginary-friend-shared-types"` until that edge is added (Finding F-G-01, high);
- ⚠️ **no `@types/better-sqlite3` devDep** — the package ships no bundled TS types and the gateway will fail `tsc --noEmit` the moment it `import Database from "better-sqlite3"` (Finding F-G-02, high);
- ⚠️ root `package.json` is missing the `packageManager` field, so `pnpm turbo run …` from the repo root errors out (Finding F-G-03, high);
- ⚠️ several smaller items detailed in §5.

---

## 1. Scaffold Inventory — `apps/gateway`

### Directory layout (real)

```
apps/gateway/
├── package.json
├── tsconfig.json
├── node_modules/             # populated; pnpm-managed
└── src/
    └── index.ts              # 749 bytes, hello-world Fastify stub
```

There is **no `tsup.config.ts`**, **no `.env.example`**, **no `vitest.config.*`**, **no `tests/` or `__tests__/` directory**, **no `routes/` or `plugins/` subfolders**, **no `fastify.d.ts` module-augmentation file**. `dist/` is gitignored.

### `apps/gateway/package.json` (verified)

| Aspect | Value | Notes |
|--------|-------|-------|
| `name` | `imaginary-friend-gateway` | matches `architecture.md §4` |
| `private` | `true` | ✓ |
| `main` | `dist/index.js` | tsup default output |
| Scripts | `dev` / `build` / `test` / `typecheck` | **No `lint` script** despite `turbo.json` declaring a `lint` task (low: turbo will treat the missing script as a no-op cache hit). **No `start` script** — production launch must currently be `node dist/index.js` after `pnpm build`. |
| `dev` | `tsup src/index.ts --watch --onSuccess "node dist/index.js"` | ✓ usable for local dev |
| `test` | `vitest` | ✓ but no test files present yet |
| `typecheck` | `tsc --noEmit` | ✓ passes against the current stub (`pnpm typecheck` exits 0) |

#### Runtime dependencies (installed versions verified via `pnpm list --depth 0`)

| Declared | Installed | Architecture pin (§3) | Verdict |
|----------|-----------|------------------------|---------|
| `fastify ^5.8.5` | `5.8.5` | `^5` | ✓ |
| `fastify-sse-v2 ^4` | `4.2.2` | `^4` (post-F-2 fix) | ✓ — F-2 from `scaffold-report.md` is genuinely closed; the unscoped community package is what's installed. |
| `@fastify/rate-limit ^10.3.0` | `10.3.0` | `^10` | ✓ |
| `openai ^6.37.0` | `6.37.0` | (architecture row says `^4.76` — see Finding F-G-04, low) | ⚠️ |
| `pino ^10.3.1` | `10.3.1` | (architecture row says `^9` — see Finding F-G-04, low) | ⚠️ |
| `zod ^4.4.3` | `4.4.3` | (architecture row says `^3.23` — see Finding F-G-04, low) | ⚠️ |
| `better-sqlite3 ^12.9.0` | `12.9.0` | `^11` (architecture) → `^12` (scaffold-report) | ⚠️ minor drift acknowledged in scaffold-report |

#### Dev dependencies (verified)

| Declared | Installed | Notes |
|----------|-----------|-------|
| `@types/node ^25.6.2` | `25.6.2` | ✓ |
| `supertest ^7.2.2` | `7.2.2` | ✓ but no integration tests yet |
| `tsup ^8.5.1` | `8.5.1` | ✓ |
| `typescript 5.6` | `5.6.3` | ✓ |
| `vitest ^4.1.5` | `4.1.5` | ✓ — note: shared-types still uses `vitest ^2.0.0` (verified at `5.6.3` typecheck installs OK; mixed major versions in workspace is tolerated) |
| **(missing)** `@types/better-sqlite3` | — | **F-G-02 — high.** `better-sqlite3` ships zero TS types (verified: `node_modules/better-sqlite3/lib/` has only `.js` files; `package.json` has no `types`/`typings` field). `import Database from "better-sqlite3"` will type-error. |

### `apps/gateway/tsconfig.json` (verified)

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
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true
  },
  "include": ["src"]
}
```

- `module: NodeNext` + `moduleResolution: NodeNext` means **ESM-with-explicit-`.js`-extensions** is the import style (matching what shared-types already does — every internal import is `./primitives.js` etc.). Anything we write under `apps/gateway/src/` must follow the same convention.
- `strict: true` is on; combined with the missing `@types/better-sqlite3` (F-G-02) this is what will surface the type-error.
- `skipLibCheck: true` masks shared-types issues but cannot rescue a missing module type — `Cannot find module 'better-sqlite3' or its corresponding type declarations` will still fire.
- No `references`, no `paths`. Workspace-package consumption goes through `node_modules/imaginary-friend-shared-types/dist/index.d.ts` (resolved via pnpm symlink, **once the dep edge is declared in `package.json`** — see F-G-01).

### `apps/gateway/src/index.ts` (full content — 27 lines)

The current stub:

1. Imports `Fastify` from `"fastify"`, `pino` from `"pino"`, `z` from `"zod"`. Lines 2–4.
2. Defines a tiny `HealthResponse = z.object({ status, service })` schema. Lines 6–9.
3. Builds a `pino` logger keyed off `LOG_LEVEL` env var. Line 11.
4. Constructs `Fastify({ loggerInstance: logger })` (the explicit-instance form of the `logger` server option in Fastify 5). Line 13.
5. Registers `GET /health` returning the parsed health response. Lines 15–20.
6. Listens on `PORT ?? 3000`, host `0.0.0.0`. Lines 22–26.

What is **not** in the stub but is required by every architecture section relevant to this feature:

- No `fastify-sse-v2` registration anywhere.
- No `@fastify/rate-limit` registration anywhere.
- No `better-sqlite3` Database open / WAL / schema setup.
- No bearer or ephemeral-token verification hook.
- No request-id propagation customisation (Fastify default is in effect; default uses incoming `request-id` header if present, else a monotonic counter — see §4 *Library verification*).
- No `POST /v1/turn`, `/v1/session/start`, `/v1/session/refresh` routes.
- No structured error contract beyond Fastify's defaults (e.g., no `errorResponseBuilder`, no global onError hook).
- No graceful-shutdown (`app.close()` on SIGTERM) or DB-handle close hook.

### Confirms / refutes `scaffold-report.md` F-2

**F-2 says:** the architecture-listed `@fastify/sse-v2` (scoped) does not exist on npm, and the scaffold installed the other 6 runtime deps without it; resolution = update the architecture row to `fastify-sse-v2 ^4` (unscoped) and run `pnpm --filter imaginary-friend-gateway add fastify-sse-v2`.

**Codebase as of this research:** `apps/gateway/package.json:27` declares `"fastify-sse-v2": "^4"`; `pnpm list` confirms `fastify-sse-v2 4.2.2` is installed. **F-2 is closed in the actual `package.json`** (matches the scaffold-report-stated amended commit). The architecture.md text is also already updated (`§3` row reads `fastify ^5, fastify-sse-v2 ^4` — see architecture.md:66).

---

## 2. Shared-Types Surface Relevant to Gateway Work

`packages/shared-types` is built and exports the following from `dist/index.{js,d.ts}` (re-exported from `src/index.ts`).

> Path convention below: all line numbers are within the `src/` source files; the `dist/` bytes are 1:1 from `tsc` build, so consumers `import` against the `dist/index.d.ts` resolved via the package's `types` field (`packages/shared-types/package.json:8`).

### 2.1 Zod schemas the gateway must consume

| Schema | File:lines | What the gateway uses it for |
|--------|------------|------------------------------|
| `KidSafeRequest` | `packages/shared-types/src/turn-envelope.ts:4–21` | Body validation on `POST /v1/turn`. Includes `session_id` (UUID), `bearer_hash` (`z.string().length(64)`), `audio_chunk` (`z.instanceof(Uint8Array)` — note the inline `// DEVIATION` comment at line 7 explaining `Uint8Array` was chosen over `Buffer` for cross-runtime parity with mobile), `audio_format`, `memory_envelope`, `activity_mode`, `client_caps.cue_protocol_version: z.literal(1)`. |
| `KidSafeResponse` | `packages/shared-types/src/sse-response.ts:5–31` | The SSE-event discriminated union (`token` / `cue` / `refusal` / `error`). The gateway emits these via `reply.sse()`. The `refusal` variant carries `refusal_reason: RefusalReason` and `copy: string` (line 22–24). |
| `RefusalReason` | `packages/shared-types/src/primitives.ts:14–26` | The 9-value enum: `profanity`, `nsfw`, `unsafe_topic`, `crisis`, `hallucination_risk`, `physical_safety`, **`rate_limit`**, **`memory_envelope_too_large`**, `unknown`. The two bolded values are exactly what the audit-log + rate-limit + envelope-413 paths in §5 / §7 of the architecture point to. |
| `IsoTimestamp` | `packages/shared-types/src/primitives.ts:7` | `z.string().datetime({ offset: true })`. Used in `created_at` / `expires_at` and naturally maps to the `ts_received` audit-log column. |
| `MemoryRecord` / `Companion` / `ChildProfile` / `MemorySnippet` | `packages/shared-types/src/memory.ts:4–43` | Read-only on the gateway side (the gateway never persists these); used inside the `KidSafeRequest.memory_envelope` validation. |
| `validateMemoryEnvelopeSize(snippets)` | `packages/shared-types/src/memory.ts:53–56` | Enforces ≤ 64 entries AND ≤ 32 KB serialised JSON. Returns `boolean`. The gateway's 413 path on envelope overflow can call this directly instead of recomputing the cap. |
| `AnimationCue` / `AnimationCueName` | `packages/shared-types/src/animation-cue.ts:4–23` | Used by future cue-demux work; the SSE `cue` event in `KidSafeResponse` already inlines the same fields (`name`, `intensity`, `delay_ms`) — see `sse-response.ts:13–18` and the inline comment "Fields are spread from AnimationCue to avoid `.merge()` Zod 4 API uncertainty (RF-M-03)" — meaning the gateway can validate cues against either schema. |

### 2.2 Provider interfaces the gateway must implement

All exported via `packages/shared-types/src/providers/index.ts`:

| Interface | File:lines | Method shape |
|-----------|------------|--------------|
| `LLMProvider` / `LLMOptions` | `providers/llm.ts:14–16` | `complete(prompt: string, options?): AsyncIterable<string>` — streaming-by-construction. |
| `STTProvider` / `AudioFormat` | `providers/stt.ts:8–11` | `transcribe(audio: Uint8Array, format: AudioFormat): Promise<string>` — **NOTE**: this is a **non-streaming** signature (`Promise<string>`, not `AsyncIterable<string>`), even though the architecture row §3 calls for "streaming model id `gpt-4o-transcribe`". The provider interface returns a final transcript, not an async-iterable of partials. This is observable but not necessarily wrong — the gateway can still drive a streaming OpenAI call internally and resolve the Promise on the final chunk. Surfaced as F-G-05 (low). |
| `TTSProvider` / `TTSOptions` | `providers/tts.ts:14` | `synthesize(text: string, options?): AsyncIterable<Uint8Array>` — streaming. |
| `VisionProvider` | `providers/vision.ts:7–9` | `describe(image: Uint8Array, prompt: string): Promise<string>` |
| `ModerationProvider` / `ModerationResult` | `providers/moderation.ts:13–15` | `moderate(text: string): Promise<{ flagged, categories, scores? }>` — the pre/post-LLM "sandwich" classifier. |

### 2.3 Things the shared-types package does NOT currently export (gaps)

The scope of this feature, per the inherited area description, includes audit log, ephemeral tokens, and rate-limiting context. These shapes are **NOT** in `packages/shared-types`:

- **Audit-log row schema** (the §6.2 fields: `request_id`, `session_id`, `ts_received`, `model_id`, `input_moderation`, `output_moderation`, `refusal_reason?`, `latency_ms { stt, llm_ttft, tts_first_audio, end_to_end }`, `error?`) — **not present** as a zod schema. Consumers would have to define it locally inside `apps/gateway` or add it to shared-types. Surfaced as F-G-06 (medium).
- **Session-start request/response envelope** (`POST /v1/session/start` body and the `{ ephemeral_token, ttl_seconds, server_time, session_id }` response shape from `architecture.md §7 *Per-session ephemeral token*`) — **not present**. Same observation. F-G-06.
- **Latency-marker schema** referenced by the §5 *Responsibilities by boundary* row "latency-marker schema" — **not present**. F-G-06.

These shapes are mentioned in `architecture.md §5/§6.2/§7` but the feature-001 (shared-types) deliverable did not produce them. Since the gateway is the only consumer of those shapes at MVP (mobile only sees the `KidSafeResponse` outputs and the `ephemeral_token` opaque string), they could legitimately live in `apps/gateway/src/schemas/` instead — that is a feature-level call, not something the existing code dictates.

### 2.4 The `bearer_hash` field — observable convention

`turn-envelope.ts:7` enforces `bearer_hash: z.string().length(64)`. Length-64 hex is exactly SHA-256's output. The accompanying comment at the same line says *"SHA-256 hex digest; 64 hex chars"*. This pins the audit-log convention from `architecture.md §5 / §6.2 / §7 *Bearer extractability*`: the bearer itself is never logged; only its SHA-256 hex digest is.

The `KidSafeRequest` test at `__tests__/turn-envelope.test.ts:6` uses `"a".repeat(64)` to stand in for the digest, confirming the 64-char-string contract.

---

## 3. Monorepo Wiring

### Workspace declaration

- `pnpm-workspace.yaml` (verbatim, 3 lines):
  ```yaml
  packages:
    - 'apps/*'
    - 'packages/*'
  ```
- Root `package.json` declares `workspaces: ["apps/*", "packages/*"]` (npm-style; pnpm reads from the YAML, but the dual declaration is harmless).
- `pnpm list -r --depth 0` confirms three workspace packages resolve: `imaginary-friend@0.1.0`, `imaginary-friend-gateway@0.1.0`, `imaginary-friend-mobile@0.1.0`, `imaginary-friend-shared-types@0.1.0`.

### Turbo pipeline

- `turbo.json` declares 5 tasks under the `pipeline` key (not `tasks` — the turbo-2.x rename). All five are present: `build` (`dependsOn: ["^build"], outputs: ["dist/**"]`), `dev` (cache: false, persistent: true), `lint` (no config), `test` (`dependsOn: ["^build"]`), `typecheck` (`dependsOn: ["^build"]`).
- `pnpm turbo --version` → `2.9.12`. Turbo 2.9 still accepts the legacy `pipeline` key but emits a deprecation warning recommending migration to `tasks`. Surfaced as F-G-07 (low).
- `pnpm turbo run build --dry=json` from the repo root **fails** with `Could not resolve workspaces. Missing 'packageManager' field in package.json`. This is F-G-03 below.

### TypeScript project references / path aliases

- **None**. There is no `tsconfig.references` or `tsconfig.paths` anywhere in the repo. Workspace-to-workspace package consumption goes through plain Node module resolution → `node_modules/imaginary-friend-shared-types/dist/index.d.ts` (which exists, see §1 verified output).
- This means a consumer must (a) declare a `dependencies` (or `devDependencies`) edge against `imaginary-friend-shared-types` in its `package.json`, and (b) `pnpm install` to refresh the symlink. The mobile package does not yet declare a dep edge to shared-types either — surfaced indirectly (mobile is out of this feature's scope; not a separate finding).

### Build outputs

- `packages/shared-types/dist/` is fully populated (`*.js` + `*.d.ts` for every src file, **including the `__tests__` folder** — F-G-08 low: tests are compiled into the published artefact because `tsconfig.include = ["src"]` and tests live under `src/__tests__`. Cosmetic; doesn't break anything because `index.ts` does not re-export from `__tests__`).
- `apps/gateway/dist/` does not exist (build not yet run); `.gitignore:9` excludes `dist/`.

---

## 4. Library Verification (Targeted)

Each Clarify carry-over open question, verified against the actually-installed library version.

### 4.1 Fastify ^5 hook ordering

`apps/gateway/node_modules/fastify/types/hooks.d.ts` (Fastify 5.8.5) documents the lifecycle inline (verbatim quotes with line numbers):

| # | Hook | Line | Notes from the type file |
|---|------|------|---------------------------|
| 1 | `onRequest` | 26 | "first hook to be executed in the request lifecycle. There was no previous hook, the next hook will be `preParsing`." Body is **null**. |
| 2 | `preParsing` | 83 | "second hook … previous was `onRequest`, the next hook will be `preValidation`." Body is **null**. |
| 3 | `preValidation` | 142 | "third hook … previous `preParsing`, next `preHandler`." Body is **parsed**, validation pending. |
| 4 | `preHandler` | 198 | "fourth hook … previous `preValidation`, next `preSerialization`." Body parsed and validated. |
| 5 | `preSerialization` | 261 | "fifth hook." Skipped if payload is string/Buffer/stream/null. |
| 6 | `onSend` | 323 | "sixth hook." |
| 7 | `onResponse` | 385 | "seventh and last hook." |

**Implication for auth + rate-limit ordering:**

- **Cheapest** rejects (rate limit by `ip` — no body needed, no auth context needed) → `onRequest`. This matches `@fastify/rate-limit`'s `defaultHook = 'onRequest'` (verified at `@fastify/rate-limit/index.js:11`).
- **Bearer + ephemeral-token verification** (HMAC of `{bearer_hash, session_id, server_time, nonce}`, per `architecture.md §7`) → still possible at `onRequest` if the bearer / token come from headers (no body needed). If the token must be bound to body fields (e.g., `bearer_hash` matched against the body's `bearer_hash` claim), then push the auth check to `preValidation` (after the body is parsed) — but per architecture.md §5, `bearer_hash` is sent in the body and the bearer in a header, and the server-side check is HMAC-only with the header bearer; the body `bearer_hash` is for audit logging, not auth verification. So `onRequest` is the architecturally-correct phase for auth.
- **Per-`session_id` rate limiting** needs `session_id` from the request — which can come from a header (cheap) or the body (forces `preValidation` or later). The architecture does not specify the wire location of `session_id` for rate-limit purposes; the body is the only confirmed location (`KidSafeRequest.session_id`). If the gateway also accepts `X-Session-Id` as a header for cheap-path rate-limit lookup, both phases work; otherwise the per-session limiter must run on `preHandler` (or use `createRateLimit` inline inside the handler). This is a small but real architectural decision the spec/intent will need to make. F-G-09 (medium).
- The `RateLimitOptions.hook` setting (verified at `@fastify/rate-limit/types/index.d.ts`, type alias `RateLimitHook = 'onRequest' | 'preParsing' | 'preValidation' | 'preHandler'`) is exposed per-route, so multiple limiters at different phases is fully supported.

### 4.2 `fastify-sse-v2 ^4` (unscoped) registration shape

Verified directly from the installed `lib/`:

- **Default + named export:** `FastifySSEPlugin` (`lib/index.d.ts:2`). It is wrapped in `fastify-plugin@^4.3.0` with `{ name: "fastify-sse-v2", fastify: ">=3" }` (`lib/index.js`), so it is **encapsulation-bypassing** — once registered, it decorates every reply globally.
- **Plugin options:** `{ retryDelay?: false | number; highWaterMark?: number }` only (`lib/types.d.ts:1–10`). Default `retryDelay` is 3000ms; `false` disables the auto-emitted `retry: …` frame on first event.
- **Reply decorator:** `reply.sse(source: AsyncIterable<EventMessage> | EventMessage): void` (declared via `declare module "fastify"` augmentation at `lib/index.d.ts:31–34`). On first call:
  - Sets `Content-Type: text/event-stream; charset=utf-8`, `Connection: keep-alive`, `Cache-Control: no-cache,no-transform`, `x-no-compression: 1`.
  - Calls `reply.hijack()` — Fastify's normal serialization is bypassed; the rest of the lifecycle (preSerialization, onSend, default reply payload, `reply.send()`) is **not** invoked.
  - Pushes the iterable through `it-pushable` → `it-to-stream` → `reply.raw` (Node http stream).
- **`EventMessage` shape:** `{ data?, id?, event?, retry?, comment? }` (`lib/index.d.ts:18–25`). The architecture's named-event convention (`event: cue`, `event: token`, `event: refusal`, `event: error`) maps to setting `event: "cue"|"token"|...` on each pushed message; `data` is the JSON-stringified payload.
- **Important interaction with rate-limit / auth:** because `reply.hijack()` is called, **any error thrown after the first SSE event has been written cannot be turned into an HTTP error response** — the headers are already on the wire. Auth and rate-limit MUST therefore happen before the first `reply.sse()` call. With those checks on `onRequest` / `preHandler` this is naturally the case, but the kid-safe sandwich must also be careful: a moderation refusal that happens *after* the LLM stream has begun emitting tokens has to be sent as an SSE `event: refusal` (which `KidSafeResponse` already supports), not as a 4xx HTTP response.

### 4.3 `@fastify/rate-limit ^10` per-route options shape

Verified from `apps/gateway/node_modules/@fastify/rate-limit/types/index.d.ts` and `index.js`:

- **Default hook:** `'onRequest'` (`index.js:11`). Override via `RateLimitOptions.hook: 'onRequest'|'preParsing'|'preValidation'|'preHandler'`.
- **`keyGenerator`** (per-route): `(req: FastifyRequest) => string | number | Promise<string | number>`. Default `(req) => req.ip` (`index.js:29`). For the architecture's three independent counters (`bearer` / `session_id` / `ip`), three separate route-level rate-limit registrations (or three calls to `createRateLimit`) with three different keyGenerators are the canonical shape.
- **`max`** and **`timeWindow`** can both be functions of `(req, key)` — including async — making per-bearer dynamic budgets straightforward (e.g., reading the `RATE_LIMIT_BEARER_DAILY` env once per process or per request).
- **`errorResponseBuilder(req, ctx)`**: full custom 429 body. `ctx = { statusCode, ban, after, max, ttl }`. The architecture's mandated 429 body `{ refusal_reason: "rate_limit", retry_after_seconds: <int> }` is built here. `after` is already the human-readable duration string (e.g. `"5 seconds"`), but `ttl` (ms) lets us compute `retry_after_seconds = Math.ceil(ttl / 1000)`. The plugin auto-sets the `Retry-After` HTTP header before calling the builder.
- **`createRateLimit(options)`** decorator (`FastifyInstance.createRateLimit`, types/index.d.ts): returns an inline `(req) => Promise<{ isAllowed: true, key } | { isAllowed: false, … }>` — useful for the architecture's *void-the-ephemeral-on-429* path, which needs to know the verdict from inside the route handler (after the bearer has been resolved) rather than purely as a hook.
- **Per-route override syntax:** `{ config: { rateLimit: { … } } }` on a route definition, OR `app.addHook('onRoute', …)`, OR registered via the route's own `preHandler` chain through the type-augmented `app.rateLimit(opts)` factory. All three are equivalent end-states.
- **Headers:** the plugin emits `x-ratelimit-limit` / `x-ratelimit-remaining` / `x-ratelimit-reset` / `retry-after` by default (toggleable via `addHeaders`). The Draft-spec form (`ratelimit-limit` etc., no `x-` prefix) is opt-in via `addHeaders: { 'ratelimit-limit': true, … }`.

### 4.4 `better-sqlite3 ^12` — pragma + WAL + incremental_vacuum semantics

- **Pragma surface (verified from `lib/methods/pragma.js`, all 12 lines):**
  ```js
  module.exports = function pragma(source, options) {
    if (options == null) options = {};
    if (typeof source !== 'string') throw new TypeError('Expected first argument to be a string');
    const simple = getBooleanOption(options, 'simple');
    const stmt = this[cppdb].prepare(`PRAGMA ${source}`, this, true);
    return simple ? stmt.pluck().get() : stmt.all();
  };
  ```
  → `db.pragma('journal_mode = WAL')` runs `PRAGMA journal_mode = WAL` literally; with `{ simple: true }` returns the single string `"wal"` from the result row; without `simple` returns a row array.
- **WAL mode:** enabled by `db.pragma('journal_mode = WAL', { simple: true })`. WAL is persistent — once set, it sticks across opens. WAL also implies a `-wal` and `-shm` sidecar file alongside the DB file; the existing `.gitignore:34–36` already covers `*.sqlite`, `*.sqlite-journal`, and `*.db` but NOT `*.sqlite-wal` or `*.sqlite-shm` — F-G-10 (low: cosmetic, since the audit-log file path will not be inside the repo at runtime).
- **`incremental_vacuum` semantics:**
  - Requires `PRAGMA auto_vacuum = INCREMENTAL` to have been set **before any tables were created**. After tables exist, `auto_vacuum` cannot be changed without a `VACUUM` rebuild.
  - Once `auto_vacuum = INCREMENTAL` is in effect, `PRAGMA incremental_vacuum(N)` reclaims up to `N` free pages on demand. With no argument, it reclaims all free pages.
  - The architecture's daily-rotation pattern (§6.2 *append-only ring; rotated daily; retained ≤ 30 days*) doesn't strictly require `incremental_vacuum` — daily file rotation already bounds disk use — but using it inside a single long-lived audit DB is also a valid implementation. Either choice is consistent with the installed library.
- **Concurrency:** `better-sqlite3` is synchronous, single-writer. WAL mode allows concurrent readers but only one writer at a time; for the audit-log workflow (single gateway instance, single writer thread) this is the simple-and-correct choice.

### 4.5 `pino ^10` Fastify child-logger / request-id propagation

- **Fastify integration shape (verified):** `Fastify({ loggerInstance: pino(...) })` (the form already used in `apps/gateway/src/index.ts:13`). Fastify 5 also exposes `genReqId`, `requestIdHeader`, and `requestIdLogLabel` server options (verified `apps/gateway/node_modules/fastify/fastify.d.ts:134–137`).
- **Per-request child logger:** Fastify automatically calls `parent.child({ reqId: request.id })` (configurable via `childLoggerFactory`, server option at `fastify.d.ts:172`) and exposes the result as `request.log`. So `request.log.info({ … }, 'msg')` already includes the `reqId` field; no manual binding is needed.
- **`request.id` source:** by default Fastify reads the incoming `request-id` header (case-insensitive); override the header name via `requestIdHeader` (or set `requestIdHeader: false` to disable). If absent, Fastify generates an in-process incrementing counter. **For the architecture's UUID-v7 audit-log `request_id` column** (`§6.2`), the gateway should set `genReqId: () => uuidv7()` (or similar). Surfaced as F-G-11 (medium: not a bug, but a missing scaffold step).
- **Pino child shape:** `parent.child(bindings: object, options?: ChildLoggerOptions): Logger` (`pino/pino.d.ts:85`). Bindings appear on every log line; child loggers inherit the parent's transport, level, and serializers. The audit-log writer can take `request.log` directly — no separate logger setup needed.
- **Hot-path note:** pino's child creation is fast enough (microseconds) that per-request child loggers are the canonical pattern. The `onChild` callback (`pino.d.ts:88`) is the place to inject extra bindings if ever needed (e.g., `gateway_version`).

---

## 5. Gaps & Risks (vs. architecture.md §3 / §7)

The following findings list concrete codebase realities that diverge from the architecture's expectations. Severities follow `SUBAGENTS.md §6`. None are blockers for *starting* the feature; F-G-01, F-G-02, and F-G-03 must be fixed in any first-slice implementation before the first `tsc --noEmit` will pass with real gateway code.

| ID | Severity | Location | Description | Suggested action |
|----|----------|----------|-------------|------------------|
| **F-G-01** | **high** | `apps/gateway/package.json:23–32` | The gateway does **not** declare `imaginary-friend-shared-types` in its `dependencies`. `architecture.md §4` lists shared-types as a workspace dep of the gateway. Without the edge, `import { KidSafeRequest } from "imaginary-friend-shared-types"` cannot resolve, and `pnpm install` will not symlink the package into `apps/gateway/node_modules/`. | Add `"imaginary-friend-shared-types": "workspace:*"` to gateway `dependencies` and run `pnpm install` (or have the first feature slice do this as its first edit). |
| **F-G-02** | **high** | `apps/gateway/package.json:16–22` (devDependencies); `apps/gateway/node_modules/better-sqlite3/lib/` (no .d.ts) | `better-sqlite3 12.9.0` ships zero TypeScript types and `package.json` has no `types`/`typings` field. With `strict: true` in `tsconfig.json:5`, any import will fail typecheck with `Cannot find module 'better-sqlite3' or its corresponding type declarations`. | Add `"@types/better-sqlite3": "^7.6"` (community-maintained, tracks v11+v12 API closely) to gateway `devDependencies`. |
| **F-G-03** | **high** | root `package.json` | Missing `packageManager` field. `pnpm turbo run …` from repo root fails with `Could not resolve workspaces. Missing 'packageManager' field in package.json`. The `pnpm build`/`pnpm test`/`pnpm typecheck`/`pnpm lint` root scripts that the README documents are non-functional. | Add `"packageManager": "pnpm@9.x.y"` to root `package.json` (set to whatever pnpm version the project standardises on; verify with `pnpm --version`). |
| F-G-04 | low | `architecture.md §3 Tech Stack` rows for Validation / Logging / LLM provider | Architecture pins `zod ^3.23`, `pino ^9`, `openai ^4.76`, `expo-sqlite ^15` (mobile), but installed are `zod 4.4.3`, `pino 10.3.1`, `openai 6.37.0`. The architecture text and the actual `package.json` have drifted. Not a defect — `crispy-scaffold` is allowed to resolve `^x` to current — but the architecture row text is stale. The shared-types code already targets zod 4 idioms (`z.uuid()` is zod-4-only; `z.int()` likewise) so the scaffold is the source of truth. | Update `architecture.md §3` to reflect actual installed pins, OR explicitly leave the row as informative (matching the existing F-M-05 convention for the Expo family). |
| F-G-05 | low | `packages/shared-types/src/providers/stt.ts:8–11` | `STTProvider.transcribe(...)` signature returns `Promise<string>`, not an `AsyncIterable`. The architecture row §3 calls for "**streaming** model id `gpt-4o-transcribe`". An implementation can still drive a streaming OpenAI call internally and resolve the Promise on the final transcript, but the *interface* hides that ability from callers — meaning the gateway cannot stream partial transcripts upstream into the LLM call without an out-of-band channel. | Either (a) accept this as the intended PoC shape (final-transcript-then-LLM), or (b) widen the interface to `transcribe(...): AsyncIterable<string>` to mirror `LLMProvider.complete` and `TTSProvider.synthesize`. Decision belongs to the spec/intent stage. |
| F-G-06 | medium | `packages/shared-types/src/` | The audit-log row schema (§6.2 fields), the session-start request/response envelope (§7 *Per-session ephemeral token* response shape), and the latency-marker schema referenced by §5 *Responsibilities* are NOT exported from shared-types. They are only described prose-style in `architecture.md`. | Decide where these schemas live: (a) extend shared-types with `audit-log.ts` + `session.ts` + `latency.ts`, or (b) keep them gateway-local under `apps/gateway/src/schemas/`. Option (b) is tenable because mobile only sees `KidSafeResponse` and the opaque token string. |
| F-G-07 | low | `turbo.json:2` | Uses the legacy `"pipeline"` key. Turbo 2.x renamed this to `"tasks"` and tolerates `pipeline` only with a deprecation warning. | Rename `pipeline` → `tasks`. Pure cosmetic / suppresses the warning. |
| F-G-08 | low | `packages/shared-types/dist/__tests__/` | Test files compile into the published `dist/` because `tsconfig.include = ["src"]` and tests live under `src/__tests__`. Doesn't break consumers (the barrel doesn't re-export them) but inflates the artefact. | Add `"exclude": ["src/__tests__"]` to `packages/shared-types/tsconfig.json`. Out of scope for this feature folder; flag for a future shared-types tidy. |
| F-G-09 | medium | `architecture.md §5 *Responsibilities by boundary*` + `architecture.md §7 *Rate limiting* keys: bearer, session_id, ip` | The architecture mandates `session_id` as a rate-limit key but doesn't specify the wire location for the cheap-path lookup. `KidSafeRequest.session_id` is in the body; reading it forces the rate-limit hook to `preValidation` or `preHandler` (after body parsing), which is more expensive than `onRequest`. If the wire contract isn't extended with a `X-Session-Id` (or similar) header, the rate-limit phase is forced to be late. | The feature spec/intent should pin the wire location. Two acceptable options: (i) add `X-Session-Id` header (client-mirrored from the body) and run rate-limit on `onRequest`; (ii) accept later-phase rate-limit and run on `preHandler`. Both are within the installed library's capability. |
| F-G-10 | low | `.gitignore:34–36` | `*.sqlite`, `*.sqlite-journal`, `*.db`, `*.db-journal` are ignored, but `*.sqlite-wal` and `*.sqlite-shm` are NOT. With WAL mode (which the audit-log will use), the `-wal` and `-shm` sidecar files can land in the working tree if a developer happens to run the gateway with the audit-DB file inside the repo. | Add `*.sqlite-wal`, `*.sqlite-shm`, `*.db-wal`, `*.db-shm` to `.gitignore`. Cosmetic. |
| F-G-11 | medium | `apps/gateway/src/index.ts:13` (no `genReqId` set) | `architecture.md §6.2` mandates UUID v7 for the `request_id` audit-log column. Fastify's default `genReqId` returns an in-process incrementing counter (or echoes the `request-id` request header), neither of which is UUID v7. | Set `Fastify({ loggerInstance, genReqId: () => uuidv7() })` (using `crypto.randomUUID()` is **v4**, not v7 — a UUID-v7 helper or the `uuid@^11` package's `v7()` is needed). Not a bug in the existing stub since the audit log isn't wired yet, but the first audit-log slice has to address this. |
| F-G-12 | low | absence of `apps/gateway/.env.example` | `scaffold-report.md §next-steps:6` lists `OPENAI_API_KEY`, `GATEWAY_BEARER`, `GATEWAY_TOKEN_HMAC_SECRET` as required env vars. Only `OPENAI_API_KEY` is named in the root `.env`. There is no `apps/gateway/.env.example` template developers can copy. | Create `apps/gateway/.env.example` listing the three required vars (with placeholder values), plus the optional `RATE_LIMIT_BEARER_DAILY`, `RATE_LIMIT_BEARER_30D`, `LOG_LEVEL`, `PORT`, `DEBUG_AUDIT_TRANSCRIPTS`. |
| F-G-13 | low | `apps/gateway/package.json:7–12` (scripts) | No `lint` script declared. `turbo.json:5` declares a `lint` pipeline task; turbo will treat the missing script as a cache-hit no-op, which silently bypasses any future lint integration. No `start` script either — production launch is `node dist/index.js` after `pnpm build`, which is fine but undocumented. | Optional: add `"lint": "echo no-op-yet"` placeholder and `"start": "node dist/index.js"`. |

---

## 6. Test Coverage (gateway side)

| Area | Test files | Coverage notes |
|------|-----------|----------------|
| `apps/gateway/src/` | **none yet** (`vitest` declared, no `*.test.ts`/`*.spec.ts` files exist anywhere under `apps/gateway/`) | The only behaviour testable today is the `/health` route; `supertest` is already a devDependency and ready for integration tests. |
| `packages/shared-types/src/` (consumed by gateway, included for context only) | `__tests__/animation-cue.test.ts`, `memory.test.ts`, `primitives.test.ts`, `providers.type-test.ts`, `sse-response.test.ts`, `turn-envelope.test.ts` (all under `src/__tests__/`) | Comprehensive zod-shape tests. The `KidSafeRequest` test (`turn-envelope.test.ts`) explicitly covers the `bearer_hash.length(64)` constraint, the `Buffer extends Uint8Array` accept-path, and the `cue_protocol_version: z.literal(1)` reject path. Vitest version drift inside the workspace: shared-types pins `vitest ^2.0.0`, gateway pins `vitest ^4.1.5` — both resolve independently in their own `node_modules/`, no conflict at runtime. |

---

## 7. Key Files Reference (quick lookup)

| File | Purpose |
|------|---------|
| `apps/gateway/package.json` | Gateway manifest. All seven runtime deps + four dev deps + scripts. **Missing**: shared-types workspace dep edge, `@types/better-sqlite3`. |
| `apps/gateway/tsconfig.json` | `NodeNext` ESM, `strict: true`, `target: ES2022`, `outDir: dist`, `rootDir: src`. |
| `apps/gateway/src/index.ts` | 27-line Fastify hello-world stub. Health route + pino logger + listen. |
| `packages/shared-types/src/index.ts` | Barrel export. The single import path for the gateway. |
| `packages/shared-types/src/turn-envelope.ts` | `KidSafeRequest` schema. Body validation contract. |
| `packages/shared-types/src/sse-response.ts` | `KidSafeResponse` discriminated union. SSE event vocabulary. |
| `packages/shared-types/src/primitives.ts` | `RefusalReason` (9 values), `IsoTimestamp`. |
| `packages/shared-types/src/memory.ts` | `Companion` / `ChildProfile` / `MemorySnippet` / `MemoryRecord` + `validateMemoryEnvelopeSize` helper (≤ 64 entries, ≤ 32 KB). |
| `packages/shared-types/src/providers/*.ts` | Five provider interfaces. Concrete impls live in gateway. |
| `apps/gateway/node_modules/fastify/types/hooks.d.ts` | The authoritative hook-ordering doc (lines 26, 83, 142, 198, 261, 323, 385). |
| `apps/gateway/node_modules/fastify-sse-v2/lib/{index,plugin,types}.d.ts` + `plugin.js` | SSE plugin shape: `FastifySSEPlugin`, `reply.sse()`, `EventMessage`, `SsePluginOptions`. |
| `apps/gateway/node_modules/@fastify/rate-limit/types/index.d.ts` + `index.js:11,29` | Rate-limit option shape, default hook (`onRequest`), default keyGenerator (`req.ip`). |
| `apps/gateway/node_modules/better-sqlite3/lib/methods/pragma.js` | The 12-line `db.pragma()` implementation — accepts any pragma string verbatim. |
| `apps/gateway/node_modules/pino/pino.d.ts:76–90` | `child(bindings, options)` and `onChild` callback. |
| `pnpm-workspace.yaml`, `turbo.json`, root `package.json` | Monorepo wiring. Root `package.json` is missing `packageManager` (F-G-03). |
| `.gitignore` | Covers SQLite working files except WAL/SHM sidecars (F-G-10). |
| `.env` (gitignored) | Only `OPENAI_API_KEY` declared so far. No `.env.example` (F-G-12). |

---

## 8. Anti-Patterns Observed (codebase-objective)

These are code-grounded observations. They are not statements about the planned feature.

- **Architecture text drift vs. installed manifests** (F-G-04): three rows in `architecture.md §3` cite older majors (`zod ^3`, `pino ^9`, `openai ^4`) than what's installed. The shared-types code is already written against zod-4-only APIs (`z.uuid()`, `z.int()`), so the architecture is the stale party, not the code.
- **Workspace dep edge missing on a package whose API is consumed in §3** (F-G-01): the gateway `package.json` doesn't declare the shared-types dep. This is the single biggest scaffold gap. It implies either (a) the gateway was scaffolded before `imaginary-friend-shared-types` was renamed/finalised, or (b) `crispy-scaffold` doesn't currently auto-wire workspace edges.
- **Missing `@types/better-sqlite3`** (F-G-02): the architecture mandates `better-sqlite3` and `strict: true` TS, but the type-shim package was never installed. This is a near-certain typecheck failure waiting on the first audit-log slice.
- **No `.env.example`** (F-G-12): scaffold-report.md explicitly lists three required env vars; the only place they're documented today is the scaffold report itself.
- **Turbo legacy `pipeline` key** (F-G-07): minor; turbo 2.x deprecation only.

None of these constitute "anti-patterns" in the design-smell sense — they are scaffold-completion gaps. There are no observable design anti-patterns in the existing 27-line stub or in the shared-types package.

---

## 9. Summary

The gateway scaffold is **functionally minimal but cleanly structured**: dependencies are all installed at the correct major versions, the F-2 `fastify-sse-v2` typo is resolved in the actual `package.json`, the existing 27-line stub typechecks, and the `imaginary-friend-shared-types` package exports a complete and well-tested zod surface for `KidSafeRequest`, `KidSafeResponse`, `RefusalReason`, the memory record family, the animation-cue schema, and the five provider interfaces. The libraries called out in the Clarify carry-over questions (Fastify 5 hooks, fastify-sse-v2 4, @fastify/rate-limit 10, better-sqlite3 12, pino 10) all expose the API shapes the architecture assumes — verified directly against installed `node_modules/.../*.d.ts` and `*.js`.

Three concrete gaps must be fixed before the first real gateway slice can typecheck: (1) the missing `imaginary-friend-shared-types` workspace dep edge in the gateway `package.json`; (2) the missing `@types/better-sqlite3` devDep; (3) the missing `packageManager` field at the root that is breaking `pnpm turbo run` from the repo root. A handful of medium- and low-severity items follow (audit-log / session-start / latency schemas not in shared-types; `genReqId` not set to UUID v7; `session_id` rate-limit-key wire location undecided; `.env.example` and WAL sidecar globs missing; turbo legacy `pipeline` key; minor architecture/manifest version drift).
