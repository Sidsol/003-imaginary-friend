# Architectural Intention: Gateway Foundation & Auth (003)

**Created**: 2026-05-10
**Spec**: `spec.md`
**Research**: `research.md` (+ `CONTEXT.research-vocabulary.md` sidecar)
**Inherited architecture**: `crispy-docs/projects/003-imaginary-friend/architecture.md`
**Vision anchor**: `vision.md` §3 TH-06 (Kid-safe LLM envelope) — transport + auth + audit + observability sub-half

> **Inherited tech-stack rows are LOCKED** (`architecture.md §3` Backend framework, Auth, Logging, Database/gateway-half, Validation, CI/CD, Secrets). This intent neither contradicts nor re-litigates them. The three options below are scoped to **how this feature fits within** that locked stack, not to alternative frameworks.

---

## Current State

(Distilled from `research.md` §1–§4 + §7 + §9.)

- **Monorepo wiring is in place but incomplete.** Single git repo `imaginary-friend` (pnpm-workspaces + Turborepo 2.9.12). Three workspace packages resolve: `imaginary-friend-gateway` (`apps/gateway`), `imaginary-friend-mobile` (`apps/mobile`), `imaginary-friend-shared-types` (`packages/shared-types`). Build / test / typecheck scripts wired; `tsc --noEmit` passes against the existing 27-line stub.
- **Dependencies are installed at the right majors.** `fastify 5.8.5`, `fastify-sse-v2 4.2.2` (unscoped — scaffold-report F-2 closed), `@fastify/rate-limit 10.3.0`, `pino 10.3.1`, `zod 4.4.3`, `better-sqlite3 12.9.0`, `openai 6.37.0`. Dev: `vitest 4.1.5`, `supertest 7.2.2`, `tsup 8.5.1`, `typescript 5.6.3`, `@types/node 25.6.2`.
- **The `apps/gateway/src/index.ts` stub is functionally minimal.** Logger + `Fastify({ loggerInstance })` + `GET /health` + listen. No SSE registration, no rate-limit registration, no `better-sqlite3` open, no bearer/token verification, no `/v1/session/*` routes, no `genReqId`, no graceful-shutdown.
- **`packages/shared-types` exports the consumed surface.** `KidSafeRequest`, `KidSafeResponse`, `RefusalReason` (9-value zod enum including `rate_limit`), `IsoTimestamp`, `MemoryRecord` family, `AnimationCue`, and all five provider interfaces. Comprehensive vitest tests.
- **Three scaffold gaps are blocking** any real gateway slice from typechecking / building (research §5, severity high):
  - **F-G-01** — `apps/gateway/package.json` does not declare `imaginary-friend-shared-types` as a workspace dep (cannot `import { RefusalReason }` until added).
  - **F-G-02** — `@types/better-sqlite3` is not a devDep; `import Database from "better-sqlite3"` will fail under `strict: true`.
  - **F-G-03** — root `package.json` is missing the `packageManager` field; `pnpm turbo run …` from the repo root errors out.
- **Medium-severity carry-overs** to resolve at intent time, not later (research §5):
  - **F-G-06** — audit-log row schema, session-start envelope, and latency-marker schema are **not** in `shared-types`. Location decision is owed to this intent.
  - **F-G-09** — `session_id` wire location for rate-limit key is undecided (body forces `preValidation`+; header allows `onRequest`).
  - **F-G-11** — `genReqId` is unset; Fastify default is incompatible with the architecture's UUID-v7 `request_id` column.
- **Library shapes were verified directly** against installed `node_modules`: Fastify 5 hook order (`onRequest → preParsing → preValidation → preHandler → preSerialization → onSend → onResponse`); `@fastify/rate-limit` `defaultHook = onRequest`, `keyGenerator` + `errorResponseBuilder` + `createRateLimit` inline decorator; `fastify-sse-v2` `reply.sse(...)` decorator that calls `reply.hijack()`; `better-sqlite3` synchronous `db.pragma('journal_mode = WAL')` + `auto_vacuum=INCREMENTAL` semantics; pino child loggers auto-bound onto `request.log` by Fastify's `childLoggerFactory`.
- **No anti-pattern smells in the stub.** What looks like "anti-patterns" in research §8 are scaffold-completion gaps (missing edges / missing fields), not design smells.

---

## Desired State

(Distilled from `spec.md` US-1 through US-10 and `architecture.md §3 / §4 / §5 / §6.2 / §7 / §9 AP-12`.)

After this feature ships, the gateway is a fully-wired Fastify ^5 server that:

1. **Bootstraps via a `buildServer()` factory** (vitest+supertest testability) + a thin `index.ts` boot file. Logger is `pino ^10` with `genReqId: () => uuidv7()` (research §4.5 F-G-11; spec NFR-6).
2. **Mints + verifies HMAC-SHA-256 ephemeral tokens** bound to `{bearer_hash, session_id, server_time, nonce}` via `POST /v1/session/start` and `POST /v1/session/refresh` (spec US-1, US-6, US-8; `architecture.md §7` *Per-session ephemeral token*).
3. **Enforces dual-secret rotation** — `GATEWAY_TOKEN_HMAC_SECRET` (primary, sign + verify) + `GATEWAY_TOKEN_HMAC_SECRET_PREVIOUS` (verify-only, 24-hour overlap) per spec US-8 + OQ-HMAC-ROTATION decision.
4. **Rate-limits independently per `bearer`, `session_id`, `ip`** via `@fastify/rate-limit` with the `architecture.md §7` budgets, voids the ephemeral on 429, and uses `RefusalReason.rate_limit` from shared-types — never a string literal (spec FR-14, US-2).
5. **Writes one audit-log row per request** to `apps/gateway/data/audit.sqlite` (`better-sqlite3`, WAL, `auto_vacuum=INCREMENTAL`) via an `onResponse` hook — best-effort, never blocks the response (spec FR-6, NFR-5; `architecture.md §6.2`).
6. **Exposes two health endpoints** — cheap `GET /health` (no auth, no DB, rate-limit-exempt, ≤ 5 ms p95) for Fly probes, and `GET /health/deep` (`OPS_BEARER`-gated, SQLite write-probe + nonce-filter size + uptime + `audit_write_failures_total` + `build_id`) for ops (spec US-5, FR-9, FR-10; OQ-HEALTH).
7. **Registers `fastify-sse-v2`** (smoke-tested only; no SSE route consumers in this feature — those land in 004 and 007) and provides a `recordLatency(marker, ms, request_id)` helper emission primitive (spec US-10).
8. **Loads configuration via a zod-validated boot schema**, fail-fast on missing required secrets, emits a `<set>`-only redacted boot line + `bearer_extractability_posture: supervised_demo_only` posture marker (spec US-7, FR-5, FR-11; `architecture.md §7` F-M-06).
9. **Ships a CI dep-allowlist check** that fails the build if any banned analytics SDK appears in the gateway's `pnpm-lock.yaml` resolution (spec FR-13, US-9; `architecture.md §9 AP-12`).
10. **Ships `docs/runbooks/secrets.md`** at the monorepo root describing the 90-day rotation cadence + 24-hour dual-secret window + nightly audit-log retention procedure (spec FR-12).

---

## Gap Analysis

### Must Build (New)

- **`apps/gateway/src/server.ts`** — exported `buildServer(opts: ServerOpts): FastifyInstance` factory that registers plugins in the locked order below. Pure construction, no `app.listen` — that's how vitest+supertest gets to it.
- **`apps/gateway/src/plugins/`** — six Fastify plugins encapsulating cross-cutting concerns:
  - `observability.ts` — `pino` config (request-id correlation, child-logger autobinding) + `recordLatency()` helper + in-memory 1h rolling histogram for `/health/deep`.
  - `request-id.ts` — sets `Fastify({ genReqId: () => uuidv7() })` (or registered as a wrapper if construction-time injection is preferred); closes research F-G-11.
  - `rate-limit.ts` — registers `@fastify/rate-limit` with the §7 budgets, three independent key generators (`bearer`, `session_id`, `ip`), and a custom `errorResponseBuilder` that emits `{ refusal_reason: RefusalReason.rate_limit, retry_after_seconds }` and voids the current ephemeral token.
  - `sse.ts` — registers `fastify-sse-v2` (no route consumers yet; this is the F-2-closure ratification + a smoke test).
  - `audit-log.ts` — opens `better-sqlite3` Database, applies `journal_mode = WAL`, `auto_vacuum = INCREMENTAL` **before** the first `CREATE TABLE`, schemas the `audit` table per §6.2, exposes an `app.auditLog.write(row)` decorator, registers the global `onResponse` hook, schedules the nightly retention `DELETE WHERE ts_received < now()-30d` + `PRAGMA incremental_vacuum`, and tracks `audit_write_failures_total`.
  - `auth.ts` — bearer-only verification on `onRequest` for `/v1/session/start`; bearer + ephemeral-token verification (HMAC dual-secret) on `onRequest` for `/v1/session/refresh` and (future) `/v1/turn`. Owns the nonce bloom filter + `voidEphemeral(session_id)` action triggered from rate-limit.
- **`apps/gateway/src/routes/`** — two route groups:
  - `session.ts` — `POST /v1/session/start`, `POST /v1/session/refresh`. Inputs validated by zod schemas from `src/schemas/` (below); outputs are JSON envelopes.
  - `health.ts` — `GET /health` (cheap, no auth, rate-limit-exempt via per-route `{ config: { rateLimit: false } }`) and `GET /health/deep` (ops-bearer-gated, rate-limited normally).
- **`apps/gateway/src/schemas/`** — gateway-local zod schemas (decision below pins them here, not shared-types):
  - `ephemeral-token-claim.ts` — `{ bearer_hash, session_id, server_time, nonce }` payload shape.
  - `audit-row.ts` — extends §6.2 row shape with spec-asserted columns: `request_id`, `session_id`, `ts_received`, `model_id?`, `input_moderation?`, `output_moderation?`, `refusal_reason?`, `latency_ms`, `error?`, `investigation_hold`, **plus `kind` (closed enum: `session_start` | `session_start_unauthorized` | `session_refreshed` | `ephemeral_replay_rejected` | `rate_limit_breach` | `request_completed` | `request_error`) and `key_class?` (enum: `session_id` | `bearer_daily` | `bearer_30d` | `ip` — only set on `rate_limit_breach` rows). These two columns are asserted against by P1 acceptance scenarios US-1 AS-2/AS-4 and US-2 AS-1/AS-2 (reviewer SR-001). §6.2 is the floor; the spec extends it.**
  - `session-start-envelope.ts` — request body (`client_caps`) + response body (`{ ephemeral_token, ttl_seconds, server_time, session_id }`).
  - `latency-marker.ts` — the four named markers (`stt`, `llm_ttft`, `tts_first_audio`, `end_to_end`) with `null`-permitted shape per spec NFR-6.
  - `config.ts` — boot-time env schema covering all variables listed in `spec.md FR-11`.
- **`apps/gateway/src/lib/`** — small pure utilities the test plan in §3a treats as isolated-test candidates:
  - `hmac.ts` — `signToken(claim, secret)`, `verifyToken(token, secrets[])` (dual-secret accepting `[primary, previous?]`).
  - `nonce-filter.ts` — bloom-filter wrapper with 10-minute rolling reset, ~10k capacity, FPR ≤ 1%.
  - `bearer-hash.ts` — `sha256Hex(bearer): string` (64-char hex).
  - `latency-histogram.ts` — in-memory 1h ring storing per-marker p50/p95.
- **`apps/gateway/src/index.ts`** — thin boot file: **if `NODE_ENV !== "production"` then dynamic-import `dotenv/config` and emit `request.log.warn("loaded .env (dev only)")` once at boot (spec US-7 AS-3, reviewer SR-007); otherwise skip dotenv entirely.** Parse env via `schemas/config.ts`, call `buildServer()`, `app.listen({ port, host: "0.0.0.0" })`, attach SIGTERM → `app.close()` graceful shutdown, attach DB-handle close hook.
- **`apps/gateway/tests/`** — vitest+supertest integration suite covering every spec Success Criteria checkbox.
- **`docs/runbooks/secrets.md`** — at monorepo root (not under `apps/gateway`); spec FR-12.
- **`apps/gateway/.env.example`** — closes research F-G-12; lists all required + optional env vars.
- **CI dep-allowlist script** — either a vitest job under `apps/gateway/tests/dep-allowlist.test.ts` reading the gateway's `pnpm-lock.yaml` slice, or a thin Node script under `apps/gateway/scripts/dep-allowlist.mjs` invoked from the existing `test` pipeline. Spec FR-13 / US-9.
- **CI transcript-byte log-grep gate** — `apps/gateway/tests/no-transcript-bytes-in-logs.test.ts` (or `scripts/check-no-transcript-bytes.mjs` invoked from `pnpm test`) scans `apps/gateway/src/**/*.ts` for the three forbidden identifiers `audio_b64`, `transcript`, `frame_b64` appearing inside template-literal / string-concatenation arguments to `pino`/`request.log` calls and **fails the build on any hit**. Spec US-4 AS-3 / NFR-7 / architecture §7 *Voice-data minimisation*. **Ships in slice 1** alongside the dep-allowlist gate (reviewer SR-002).

### Must Modify (Existing)

- **`apps/gateway/package.json`** — add: `imaginary-friend-shared-types: workspace:*` (closes F-G-01), `@types/better-sqlite3: ^7.6` devDep (closes F-G-02), `uuid: ^11` runtime dep (research F-G-11 — `crypto.randomUUID()` is v4, not v7; `uuid@11.x` exports `v7()`). Optionally add `start: node dist/index.js` and a `lint` placeholder (research F-G-13, low — not required to ship). Optional: add `dep-allowlist: tsx scripts/dep-allowlist.mjs` script entry to surface the check in the existing turbo `test`/`lint` task graph.
- **`apps/gateway/tsconfig.json`** — no change required; existing `NodeNext` + `strict` + `target ES2022` is correct.
- **`apps/gateway/src/index.ts`** — rewrite from the 27-line stub into the thin boot file described above. The current `/health` handler moves into `routes/health.ts`.
- **Root `package.json`** — add the `packageManager: "pnpm@9.x.y"` field, where `x.y` matches `pnpm --version` at the time of the slice (closes F-G-03). **This is the only file outside `apps/gateway/**` that this feature touches.**

### Can Reuse (As-Is)

- **`packages/shared-types`** — consumed read-only via the new workspace-dep edge. `RefusalReason`, `IsoTimestamp`, and (for the future `/v1/turn`) `KidSafeRequest` / `KidSafeResponse` are imported but no schema is modified.
- **`apps/gateway/tsconfig.json`** — `NodeNext` ESM, strict, ES2022 — exactly what this feature needs.
- **`turbo.json`** — five-task pipeline (build / dev / lint / test / typecheck) is sufficient; F-G-07 (legacy `pipeline` key rename to `tasks`) is cosmetic and **out of scope** for this feature.
- **All seven runtime deps** — versions verified in research §1; no bump needed.

### Conflicts

- **No design-level conflicts.** The scaffold gaps (F-G-01/02/03) are completions, not contradictions. The schema-location decision (F-G-06) is owed to this intent, and the recommendation below resolves it without modifying any existing file in `shared-types`.

---

## Module Surface Analysis (L9 source-learning)

| Module | Required inputs | Optional inputs | Distinct callers | Deletion test | Isolated-test candidate? |
|--------|----------------|-----------------|------------------|---------------|--------------------------|
| `lib/hmac.signToken(claim, secret)` | 2 | 0 | `routes/session.ts` (`start` + `refresh`) | If deleted, both routes duplicate ~10 lines of HMAC composition. **Justified.** | ✅ Pure function, no I/O, stable interface — write isolated vitest. |
| `lib/hmac.verifyToken(token, secrets[])` | 2 | 0 | `plugins/auth.ts` (refresh path + future `/v1/turn`) | If deleted, the dual-secret loop reappears in every consumer. **Justified.** | ✅ Pure function — write isolated vitest covering primary-only, dual-secret pass, dual-secret fail, malformed-token, replayed-nonce-passthrough (the bloom check is a separate module). |
| `lib/nonce-filter.ts` (`add`, `seen`, `size`, `prune`) | varies | rolling-window ms | `plugins/auth.ts` (refresh) + `routes/health.ts` (deep) | If deleted, bloom-filter wiring leaks across files. **Justified.** | ✅ In-memory only, time-source is a constructor option for determinism — isolated vitest with fake time. |
| `lib/bearer-hash.sha256Hex(bearer)` | 1 | 0 | `plugins/auth.ts` + `plugins/audit-log.ts` + `routes/session.ts` | Simple enough to inline, but used in ≥ 3 callers. **Borderline justified — keep for clarity.** | ✅ Pure crypto — write a single happy-path test. |
| `lib/latency-histogram.ts` | varies | window ms, marker name | `plugins/observability.ts` (`recordLatency`) + `routes/health.ts` (deep) | If deleted, ring-buffer arithmetic reappears in the observability plugin and the deep-health route. **Justified.** | ✅ In-memory, deterministic with fake time — isolated vitest. |
| `plugins/audit-log.ts` | DB handle, `app.log` | retention-days override | sole writer | Fastify plugin — the encapsulation is the abstraction. **Justified.** | ⚠️ Stateful (SQLite file). Test as **integration** via supertest, not isolated. |
| `plugins/rate-limit.ts` | Fastify instance, budgets, `voidEphemeral` callback | env overrides | sole limiter | Fastify plugin — justified. | ⚠️ Test as integration (the plugin reads `req.ip`, `req.headers`). |
| `plugins/auth.ts` | hmac, nonce-filter, env | dual-secret window | sole auth surface | Fastify plugin — justified. | ⚠️ Integration (touches Fastify lifecycle hooks). |
| `routes/session.ts` | auth, hmac, audit | — | mounted once | Route module — justified. | ⚠️ Integration (supertest). |
| `routes/health.ts` | audit DB probe, nonce-filter size, build-id | — | mounted once | Route module — justified. | ⚠️ Integration (supertest). |

**Isolated-test candidates plan-consumer note:** five modules in `src/lib/` (`hmac`, `nonce-filter`, `bearer-hash`, `latency-histogram`, plus a small `claim-codec` helper if claim-decoding gets non-trivial) carry the bulk of the security-sensitive logic and have stable interfaces. They are first-class isolated-test targets; the rest stays integration-tested through supertest.

---

## Architecture Options

> The §3 tech stack (Fastify / Node / pino / better-sqlite3 / vitest / tsup) is **locked**. These options are **how to compose** the gateway inside that stack, not what to build with.

### Option A: Plugin-composition with gateway-local schemas (the recommended shape)

**Approach:** A `buildServer()` factory in `apps/gateway/src/server.ts` registers six Fastify plugins in a fixed order (`pino logger → request-id → rate-limit → sse → audit-log writer → auth → session routes → health routes`). Each plugin is a thin, encapsulated module under `src/plugins/`; routes are mounted afterward and only consume decorators / hooks that earlier plugins have installed. New zod schemas (audit-row, session-start-envelope, ephemeral-token-claim, latency-marker) live in `apps/gateway/src/schemas/`, **not** in `imaginary-friend-shared-types` — the inferred TS type is exported and ready to be re-homed if 004 / 007 later need to consume it.

- ✅ **Maps 1:1 to spec FR-1 plugin order.** The spec spells out the registration sequence (request-id → rate-limit → SSE → auth → audit-log); plugin-composition is the canonical Fastify pattern for that.
- ✅ **Honors research F-G-06 trade-space.** Mobile only sees the opaque `ephemeral_token` string + the `KidSafeResponse` SSE event union — it never sees an `AuditRow` or a `SessionStartEnvelope`. Keeping the schemas gateway-local avoids polluting `shared-types` with surfaces that have no client consumer at PoC scope (research §2.3, F-G-06 medium).
- ✅ **vitest+supertest friendly.** `buildServer()` returns a `FastifyInstance` without `listen()` — supertest binds to `app.server` directly. Each plugin is also independently testable via `Fastify().register(plugin)` in a unit test.
- ✅ **Future-proof for 004 / 007.** The SSE plugin is registered here; 004's moderation sandwich and 007's `/v1/turn` streaming proxy just mount route handlers — they don't re-register cross-cutting concerns. The `recordLatency` helper (spec US-10) is wired into `plugins/observability.ts` as a primitive ready for 007's hot path.
- ✅ **Zero contradiction with the locked stack.** Every dependency named by Option A is already installed (`fastify-sse-v2 4.2.2`, `@fastify/rate-limit 10.3.0`, `better-sqlite3 12.9.0`, `pino 10.3.1`).
- ❌ **Schemas are gateway-local until proven shared.** If 004 or 007 later needs the audit-row shape (e.g., for a transcript-aware investigation tool), the schema must be promoted to `shared-types` — a future PR, but a real cost.
- 🔧 **Effort: Medium** (~6 vertical slices per the spec's `estimated_slices=6`).
- ⚠️ **Risk: Low.** Plugin composition is Fastify's idiomatic shape; the research §4 hook verification confirms every assumption.

### Option B: Flat `index.ts` with inline plugin registration + schemas promoted to shared-types

**Approach:** Skip the `plugins/` directory; register all plugins inline in `src/index.ts`. Promote the audit-row, session-envelope, ephemeral-token-claim, and latency-marker schemas to `packages/shared-types/src/{audit-log,session,latency}.ts` so 004 / 007 can consume them without a re-home PR.

- ✅ Single-file boot is conceptually simpler.
- ✅ Schemas are pre-shared if downstream features turn out to need them.
- ❌ **Couples test setup to boot.** `buildServer()` cannot be reused without `listen()` — supertest tests have to `app.listen({ port: 0 })` and tear down a real socket, which is slower and flakier.
- ❌ **Pollutes shared-types with non-shared surfaces.** Mobile imports `imaginary-friend-shared-types` and would gain ~four schema modules it never uses, inflating the mobile bundle's type-graph (zod schemas tree-shake, but the import-graph hit shows up in tsc cold-build time).
- ❌ **Forces a coordinated schema bump** across mobile + gateway any time the audit-row evolves (e.g., adding a `pii_redactor_version` field) — a single-repo PR becomes a two-repo PR.
- ❌ **Violates the spirit of research F-G-06.** The medium finding explicitly notes mobile only sees `KidSafeResponse` + the opaque token; the schemas in question have **no mobile consumer**.
- 🔧 **Effort: Small-to-Medium** but every plugin extraction later costs a PR.
- ⚠️ **Risk: Medium.** Shared-types pollution is the more expensive direction to walk back; gateway-local → shared promotion is a single move.

### Option C: Two micro-services (auth-service + audit-service) behind a thin Fastify front

**Approach:** Split the gateway's responsibilities into in-process micro-services exposed over an internal Fastify route map — an auth service, an audit-log service, an observability service, each with its own DI-style boundary.

- ✅ "Clean" architectural separation by responsibility.
- ❌ **Massive over-engineering at PoC scope** (≤ 100 sessions × ≤ 100 turns/session). The §6.2 audit log is sized for ≤ 300k rows over 30 days; the auth surface is one HMAC + one bloom-filter check.
- ❌ **No second consumer in sight.** A micro-service abstraction is justified by ≥ 2 callers (research §3a deletion test); the only caller of any of these services is the gateway itself.
- ❌ **Contradicts `architecture.md §2` Option-A recommendation** (single Fastify gateway). Option C here would silently re-introduce a complexity that the project-level architecture explicitly rejected.
- ❌ **Slows down spec Success Criteria.** The supertest suite would have to spin up multiple Fastify instances; `pnpm --filter imaginary-friend-gateway build` would have to emit multiple bundles.
- 🔧 **Effort: Large.**
- ⚠️ **Risk: High** — invents a contradiction with the locked architecture for no concrete benefit.

---

## Selected Approach

**Option A — Plugin-composition with gateway-local schemas.**

**Rationale:**

1. **It maps 1:1 to the spec's explicit registration order** (`spec.md FR-1`: request-id → rate-limit → SSE → auth → audit-log). Plugin-composition is Fastify's *canonical* way to express that order without leaking lifecycle wiring into route handlers.
2. **It honors the F-G-06 trade-space.** Mobile is a build-time-locked binary that never sees the audit-row, the session-start envelope, or the latency-marker schema (the opaque `ephemeral_token` is the only handshake artefact mobile cares about). Keeping these schemas in `apps/gateway/src/schemas/` avoids forcing every mobile typecheck to drag in surfaces it cannot use. **The inferred TS type can be promoted to shared-types in a future single-file PR if 004 / 007 later need it** — a deliberate deferral, not a foreclosure.
3. **It is the only option that respects the §3a deletion test.** Each plugin (`auth`, `audit-log`, `rate-limit`, `observability`) has exactly one Fastify instance as its consumer; the deletion test passes (the encapsulation is the abstraction). Option C inflates this to four micro-services with one consumer each — a failed deletion test.
4. **It is the cheapest move that does not violate the locked stack.** Every dependency Option A names is already installed; the scaffold gaps F-G-01 / F-G-02 / F-G-03 are completions, not new technology adoption.
5. **It pre-positions 004 and 007 well.** The SSE plugin is registered at this layer (smoke-test only, no route consumers in 003) so 004's moderation sandwich and 007's `/v1/turn` proxy mount **route handlers**, never re-register cross-cutting plumbing. The `recordLatency(marker, ms, request_id)` helper is the emission primitive 007's hot path needs (spec US-10).

---

## Cross-Cutting Decisions

### CC-1 — Plugin registration order (locked)

The factory `buildServer()` registers plugins in this exact order:

1. **`observability` (pino + child-logger autobinding + `recordLatency` helper + in-memory 1h histogram)** — must be first so every subsequent plugin's log lines carry `reqId`.
2. **`request-id`** — sets `Fastify({ genReqId: () => uuidv7() })` at construction time. Closes research F-G-11. Note: because `genReqId` is a **server option**, not a plugin, this is technically wired in the `Fastify(...)` constructor inside `buildServer()`, with the request-id "plugin" file owning the helper + the configuration. (`architecture.md §6.2` mandates UUID v7.)
3. **`rate-limit` (`@fastify/rate-limit`)** — `onRequest` hook (the library default verified in research §4.3); three independent key generators registered on `/v1/session/*` (and prepared for `/v1/turn` in 007).
4. **`sse` (`fastify-sse-v2`)** — encapsulation-bypassing plugin (research §4.2). Registered globally so 004 / 007 routes inherit `reply.sse(...)`.
5. **`audit-log`** — opens `better-sqlite3` DB, applies WAL + INCREMENTAL pragmas **before** the first `CREATE TABLE`, decorates `app.auditLog`, registers the **global `onResponse` hook** so every request — success, 4xx, 5xx — produces exactly one row.
6. **`auth`** — bearer + ephemeral-token verifier, dual-secret HMAC, nonce bloom filter. Per-route registration: bearer-only on `/v1/session/start`; bearer + ephemeral-token on `/v1/session/refresh`; ops-bearer on `/health/deep`. **No** auth hook on `/health` (rate-limit-exempt + auth-exempt per spec US-5).
7. **`routes/session.ts`** — `POST /v1/session/start`, `POST /v1/session/refresh`.
8. **`routes/health.ts`** — `GET /health` (auth-off, rate-limit-off), `GET /health/deep` (ops-bearer-on, rate-limited normally).

Anchors: `architecture.md §3` Backend framework row (plugins named); `spec.md FR-1` (order spelled out); `research.md §4.1` (hook verification).

**Full §7 rate-limit budget enumeration** (per reviewer SR-004 — inherited from architecture.md §7 *Rate limiting*, FR-4 carries them all):

| Class | Budget | Env override (NFR-9) |
|---|---|---|
| **per `session_id`** | 60 req/min · 200 req/hour · 1,000 req/session hard cap | n/a (PoC fixed) |
| **per `bearer_hash`** | 500 req/day · 5,000 req/30-day window | `RATE_LIMIT_BEARER_DAILY`, `RATE_LIMIT_BEARER_30D` |
| **per `ip`** | 30 req/min | n/a |

The 1,000-req/session hard cap is enforced by tracking a cumulative counter keyed on `session_id` inside the audit-log read-side (cheap SQL `COUNT(*) WHERE session_id=?`); when exceeded the limiter writes an audit row with `kind: rate_limit_breach` + `key_class: session_id` and voids the ephemeral token. The 200 req/hour and 60 req/min budgets are sliding-window via `@fastify/rate-limit`'s built-in store. Plan phase translates this table directly into per-key `@fastify/rate-limit` registrations.

### CC-2 — `session_id` wire location for rate-limit key (closes research F-G-09)

**Decision: HEADER `X-Session-Id` on every rate-limited route** (`/v1/session/refresh`, `/v1/turn` (future), `/health/deep`).

**Justification:**

- `@fastify/rate-limit`'s default hook is `onRequest` (research §4.3), which runs **before** body parsing. Reading `session_id` from the body forces the rate-limit hook to `preValidation` or later, adding ~one body-parse worth of work for every request *before* the cheapest rejection path can fire.
- The cheapest correctness shape is `keyGenerator: req => req.headers['x-session-id'] ?? req.ip` — the limiter falls back to IP-keyed counting if the header is missing, which is exactly the §7 IP-class budget anyway.
- **The body remains the authoritative source for business logic.** The auth plugin still asserts `header['x-session-id'] === body.session_id` once the body is parsed (preHandler), rejecting with 401 `auth_invalid` on mismatch. The header is a *lookup hint* for the limiter; the body is the *truth source* for routing.
- **Wire-contract impact:** mobile must mirror its body `session_id` into the `X-Session-Id` header on every rate-limited request. This is a one-line change in the mobile client's request builder — flagged for sibling 007 (which owns the `/v1/turn` request envelope assembly) as a follow-on coordination. **Per reviewer SR-005: this is a tracked cross-feature wire-contract item that the plan phase must hand to 007's Clarify gate so the contract doesn't ship silently.**
- **`/v1/session/start` exception:** the start endpoint has no `session_id` yet (the client receives one in the response), so the session-id key is deliberately absent on this route. The limiter falls back to **bearer + ip** classes only for `/v1/session/start` — the bearer-class daily/30d cap remains the real ceiling.
- **Acceptable failure mode:** a malicious client sending a forged `X-Session-Id` header would land in someone else's counter — but that someone else is *also under the same bearer's daily/30d cap*, so the limiter's bearer-class counter (separately keyed by HMAC-extracted `bearer_hash`) is the real ceiling. The header is a fast-path key, not a security boundary.

Anchor: `research.md §4.1` + §5 F-G-09 (medium). Resolves the open architectural choice in the spec implicitly via FR-4 by pinning the wire location.

### CC-3 — Request-id generation (closes research F-G-11)

**Decision: `Fastify({ genReqId: () => uuidv7() })` using the `uuid@^11` package's `v7()` export.** `uuid` is added as a runtime dep on the gateway. `crypto.randomUUID()` is UUID v4 (per Node 22 docs) and **not** acceptable — `architecture.md §6.2` mandates UUID v7 for the audit-log `request_id` column. Anchor: `research.md §4.5` + §5 F-G-11.

### CC-4 — HMAC dual-secret window (resolves spec OQ-HMAC-ROTATION at code level)

**Decision:** `lib/hmac.signToken(claim, secret)` always uses the **primary** `GATEWAY_TOKEN_HMAC_SECRET`. `lib/hmac.verifyToken(token, secrets)` accepts an array `[primary]` or `[primary, previous]` and returns success on the **first** match. The boot-time config loader assembles the array from `GATEWAY_TOKEN_HMAC_SECRET` (required) + `GATEWAY_TOKEN_HMAC_SECRET_PREVIOUS` (optional). The verifier never falls back to "try without secret" — both list entries must be non-empty strings. Operators rotate via the `docs/runbooks/secrets.md` procedure (24-hour overlap, 90-day cadence). Anchor: `spec.md US-8`, `architecture.md §7` *Per-session ephemeral token*.

### CC-5 — Audit-log schema location (resolves research F-G-06)

**Decision:** Audit-row, session-start-envelope, ephemeral-token-claim, and latency-marker zod schemas live in `apps/gateway/src/schemas/`. The **inferred TS type** for `AuditRow` and `LatencyMarker` is exported but not consumed cross-package. The `AuditRow` shape extends architecture §6.2 with two columns the spec asserts against: `kind` (closed enum) and `key_class?` (optional, set only on `rate_limit_breach` rows) — reviewer SR-001. If 004 (moderation sandwich) or 007 (`/v1/turn` proxy) later needs to read or extend these shapes from outside the gateway, the schemas are eligible for a single-PR promotion to `imaginary-friend-shared-types` — that decision is deferred to those features' intent phases. **This intent does not pollute shared-types with surfaces no client consumes at PoC scope.** Anchor: `research.md §2.3` + §5 F-G-06.

### CC-6 — Two health endpoints (ratifies spec OQ-HEALTH)

- **`GET /health`** — handler is a one-line `reply.send({ status: "ok" })`. No DB touch. Auth-exempt. Rate-limit-exempt via per-route `{ config: { rateLimit: false } }` (verified in `@fastify/rate-limit` per-route override mechanism, research §4.3). Target: ≤ 5 ms p95 (spec NFR-1).
- **`GET /health/deep`** — handler runs (a) a SQLite `BEGIN IMMEDIATE; ROLLBACK` write-probe against the audit DB to confirm `sqlite_writable`; (b) reads `nonce-filter.size()`; (c) reads `latency-histogram.snapshot()`; (d) reads `audit_write_failures_total`; (e) reads `build_id` from env. Auth: bearer-mode check against `OPS_BEARER` (not `GATEWAY_BEARER`). Rate-limit: subject to a generous ops budget (e.g., 60 req/min per IP) so ops calls are never blocked but a misconfigured probe can't DDoS the deep probe. Anchor: `spec.md US-5`, OQ-HEALTH.

### CC-7 — Refusal-reason source (no string literals)

*`rate_limit` `refusal_reason` on 429 responses comes from `RefusalReason` (the only enum value this feature uses). 401 transport-auth failures use a gateway-local `error` field — `auth_invalid` | `auth_replay` — because `RefusalReason` is conceptually scoped to LLM-content refusal (architecture §6.2). The no-string-literal CI gate restricted to `refusal_reason` strings still applies; `error` field literals are scoped to `auth.ts` + `routes/session.ts`.*

**Wire shapes (final):**
- **401** → `{ error: "auth_invalid" | "auth_replay", message?: string }` — gateway-local enum, NOT from `RefusalReason`.
- **429** → `{ refusal_reason: "rate_limit", retry_after_seconds: number }` — `refusal_reason` value MUST be sourced from `RefusalReason.rate_limit` (zod enum, `packages/shared-types/src/primitives.ts:14–26`); no string literal in handler.
- **Audit rows** continue to use the `kind` enum (SR-001) for the event type and the existing `refusal_source` column (gateway-local enum: `gateway_bearer` | `ephemeral_replay` | `rate_limit` etc.) — orthogonal to wire shape.

CI gate: `tests/refusal-reason-source.test.ts` reads `apps/gateway/src/**/*.ts` via the TS compiler API and fails if a string literal matching `RefusalReason.options` appears outside an import of `imaginary-friend-shared-types`. **Scope: `refusal_reason` strings only** — `error` field literals (`auth_invalid`, `auth_replay`) are deliberately allowed in `auth.ts` and `routes/session.ts` because they are NOT `RefusalReason` members and the shared-types touch zone is not extended by this feature.

### CC-8 — Bearer extractability posture marker

`apps/gateway/src/index.ts` emits a single `pino.info({ build_id, node_version, fastify_version, model_ids, bearer_extractability_posture: "supervised_demo_only", gateway_bearer: "<set>", gateway_token_hmac_secret: "<set>", gateway_token_hmac_secret_prev: "<set>"|"<unset>", openai_api_key: "<set>", ops_bearer: "<set>" }, "boot")` line at startup (after env validation, before `app.listen`). This is the in-flight auditable marker that the gateway is **not** in a public-distribution stance, and the full field set is asserted by spec US-7 AS-2 (reviewer SR-006). If `NODE_ENV=production` AND `FLY_APP_NAME` does not match `^if-gateway-(staging|demo)$`, a `warn` line is emitted alongside (spec NFR-4). Anchor: `architecture.md §7` F-M-06; `spec.md FR-5`, US-7 AS-2.

### CC-9 — AP-12 dep-allowlist (CI enforcement)

A vitest job under `apps/gateway/tests/dep-allowlist.test.ts` reads the gateway's resolution from `pnpm-lock.yaml` (using `js-yaml`, a non-banned dev dep) and fails the test if any name in the banned list appears: `mixpanel`, **`amplitude` (bare name + any `@amplitude/*` scope, per reviewer SR-003 — was narrowed to `amplitude-js` only)**, **`@segment/*` (entire scope, per reviewer SR-003 — was narrowed to `@segment/analytics-*`)**, `firebase-analytics`, `posthog-node`, `posthog-js`, `heap-api`, and any `@sentry/*` package configured in analytics mode (the allowlist treats `@sentry/node` *without* `tracesSampleRate` configuration as acceptable; the spec leaves the exact Sentry rule open, and this intent defers to the implementation slice). Realises spec FR-13 / US-9 / NFR-8 and `architecture.md §9 AP-12`. **This is a slice-1 prerequisite, not deferred to slice 6** — without the gate, every later slice could regress AP-12 silently.

---

## Data Flow (Request Lifecycle)

A single request through the gateway, mapped to Fastify's seven-hook lifecycle (research §4.1):

```
incoming TCP/HTTP
   │
   ▼
┌─────────────────────────────────────────────────────────────────────┐
│ Fastify({ loggerInstance: pino, genReqId: () => uuidv7() })          │
│   → request.id = <uuid v7>; request.log = parent.child({reqId})      │
└─────────────────────────────────────────────────────────────────────┘
   │
   ▼
┌──────────── onRequest ────────────────────────────────────────────────┐
│  1. rate-limit (ip class)         — cheapest reject; @fastify/rate-limit│
│  2. rate-limit (X-Session-Id key) — cheap; from header                  │
│  3. rate-limit (bearer key)       — from Authorization header          │
│  4. auth: bearer check            — match GATEWAY_BEARER (constant-time)│
│  5. auth: ephemeral-token verify  — HMAC dual-secret + nonce bloom     │
│     (skipped on /v1/session/start; bearer-only on that route)          │
│  6. ops auth (only on /health/deep) — match OPS_BEARER                 │
│  ─ On any failure → respond 401/429 with RefusalReason.{auth_invalid,│
│    auth_replay, rate_limit}; on 429 ALSO void the ephemeral via       │
│    `voidEphemeral(session_id)` and add the nonce to the filter.       │
└──────────────────────────────────────────────────────────────────────┘
   │
   ▼
┌──────────── preValidation ────────────┐
│  zod body parse (session-start /      │
│  session-refresh envelope from        │
│  schemas/session-start-envelope.ts)   │
└───────────────────────────────────────┘
   │
   ▼
┌──────────── preHandler ───────────────┐
│  body↔header session_id cross-check   │
│  (CC-2 truth-source assertion)        │
└───────────────────────────────────────┘
   │
   ▼
┌──────────── handler ──────────────────┐
│  /v1/session/start: mint token,      │
│    return envelope                    │
│  /v1/session/refresh: mint token,    │
│    add old nonce to filter           │
│  /health: send {status:"ok"}         │
│  /health/deep: probe + snapshot      │
└───────────────────────────────────────┘
   │
   ▼
┌──────────── onSend / onResponse ──────────────────────────────────────┐
│  onResponse global hook (plugins/audit-log.ts):                       │
│   row = {                                                             │
│     request_id: request.id,                                           │
│     session_id: request.body?.session_id ?? request.headers['x-…'],   │
│     ts_received: <captured at onRequest start>,                       │
│     refusal_reason: request.kidsafe.refusalReason ?? null,            │
│     latency_ms: { stt:null, llm_ttft:null, tts_first_audio:null,      │
│                   end_to_end: now - ts_received },                    │
│     error: reply.statusCode >= 400 ? {status:…} : null,               │
│     investigation_hold: 0,                                            │
│   }                                                                   │
│   db.prepare(INSERT…).run(row)   // best-effort; failure → log+counter │
└──────────────────────────────────────────────────────────────────────┘
   │
   ▼
response written to wire
```

Key invariants:

- **`request.id` is the audit-log `request_id`** — single UUID v7 per request, generated at `genReqId`, propagated by Fastify's default `childLoggerFactory` into every `request.log` line.
- **Auth and rate-limit reject `before` the body is read** for cheap-path correctness. CC-2's header-keyed limiter is what makes this possible.
- **Audit row is written `onResponse`, never `onSend`** — so `reply.statusCode` is final and `latency_ms.end_to_end` is real.
- **`reply.hijack()` (called by `reply.sse(...)` in 004/007) does not bypass `onResponse`** (research §4.2 confirms hijack disables `preSerialization/onSend/default reply` but `onResponse` still fires). Audit rows are guaranteed for SSE responses too.

---

## Affected Repositories

| Repo | Workspace path | Expected changes | Confidence | Status |
|------|----------------|------------------|------------|--------|
| `imaginary-friend` (monorepo root) | `D:\Repos\imaginary-friend` | Add `packageManager: "pnpm@9.x.y"` to root `package.json` only (closes research F-G-03). **No other root-level edits.** | **High** | Unconfirmed |
| `imaginary-friend-gateway` | `D:\Repos\imaginary-friend\apps\gateway` | New `src/server.ts`, `src/plugins/*`, `src/routes/*`, `src/schemas/*`, `src/lib/*`, rewritten `src/index.ts`. `package.json` patches (add shared-types workspace dep, `@types/better-sqlite3`, `uuid`, optionally `start`/`lint` scripts and `dep-allowlist` script). `.env.example` added. Test suite under `tests/`. | **High** | Unconfirmed |
| (monorepo root) | `D:\Repos\imaginary-friend\docs\runbooks\` | New file `secrets.md` — operator runbook for HMAC rotation + audit-log retention procedure (spec FR-12). | **High** | Unconfirmed |

**Touch zone:** `apps/gateway/**` plus exactly two root-level edits (`package.json` `packageManager` field + new `docs/runbooks/secrets.md` file). **No edits to `packages/shared-types/**` or `apps/mobile/**`.** This is the only allowed cross-touch outside `apps/gateway/`.

---

## Anti-Patterns to Avoid

(From research findings + `architecture.md §9` — explicitly **do NOT** repeat these.)

- **AP-04 — Persona drift / system-prompt-injection by precocious child.** Not directly applicable here (004 owns the sandwich), but the **auth-mid-stream** corollary is: never allow an SSE stream to be authenticated after the first frame is written. Auth must complete on `onRequest`, before any `reply.sse()`. Research §4.2 confirms the constraint.
- **AP-11 — Recording / transcript retention beyond reasonable necessity.** Audit-log writes **never** include transcript bytes in shipping builds. The `DEBUG_AUDIT_TRANSCRIPTS` env flag is gated behind both `NODE_ENV !== 'production'` AND a developer-device fingerprint check that this feature ships as a noop placeholder (the fingerprint check is owned by future ops tooling; the noop placeholder is the architectural commitment).
- **AP-12 — Analytics SDK leakage.** **Hard rule, CI-enforced.** The dep-allowlist gate (CC-9) must land in slice 1. Adding any package from the banned list (including a "convenient" `@sentry/node` in analytics mode) fails CI immediately.
- **F-G-06 over-reach** (research-specific) — do **not** promote audit-row / session-envelope / latency-marker schemas to `imaginary-friend-shared-types` in this feature. Mobile has no consumer; the promotion is deferred to whichever future feature actually adds a mobile-side consumer.
- **Auth string-literal leakage** (spec FR-14) — do not write `'rate_limit'` (or any other refusal-reason value) as a string literal in route handlers. Always import from `RefusalReason`.
- **`onSend`-based audit writes** — never write the audit row in `onSend`. Use `onResponse` so the final `statusCode` and `latency_ms.end_to_end` are settled. (Research §4.1 verified the hook order.)
- **Blocking audit writes** — `db.prepare(...).run(...)` must be wrapped in a try/catch that logs the error to `pino` at `error` level, increments `audit_write_failures_total`, and **returns normally**. The audit log is best-effort; the request must complete (spec NFR-5).
- **Body-keyed rate-limit hook** (research F-G-09) — do **not** push the rate-limit hook to `preValidation` to read `body.session_id`. Use the header (CC-2).

---

## Risks & Mitigations

| Risk | Likelihood | Impact | Mitigation (anchored to this feature) |
|------|-----------|--------|---------------------------------------|
| **R-1 — AP-12 regression** (a future PR silently adds an analytics SDK) | Medium | High | CC-9 dep-allowlist CI gate **must land in slice 1**, not deferred to slice 6. Every subsequent slice runs the gate as part of `pnpm test`. |
| **R-2 — Bearer extractability residual** (`architecture.md §7` F-M-06) | Low at supervised-demo posture; High at any public-distribution slip | High | (a) Per-bearer rate cap (spec US-2) bounds harm to ≤ 500 req/day. (b) Boot log marker `bearer_extractability_posture: supervised_demo_only` (CC-8) makes the posture auditable in flight. (c) `NODE_ENV=production` + non-`if-gateway-{staging,demo}` Fly app name emits a warn line (spec NFR-4). |
| **R-3 — HMAC dual-secret window race** (a token minted under secret A is still in-flight when `_PREVIOUS` is unset) | Low | Medium | Spec US-8 prescribes 24h overlap = 48× safety margin over 30-min TTL. Verifier never decides "no secrets present" — config loader makes `GATEWAY_TOKEN_HMAC_SECRET` required, fail-fast on boot. `docs/runbooks/secrets.md` is the human procedure. |
| **R-4 — Audit-log retention drift** (the nightly DELETE silently fails) | Medium | Medium | Deletion-count `pino` line per run (spec US-3); `audit_write_failures_total` and a new `audit_retention_failures_total` (added in this intent) surfaced in `/health/deep`. Operators can alert on either being non-zero. |
| **R-5 — Nonce bloom-filter FPR-UX cost** (≤ 1% legit re-mints) | Low | Low | 30-min token TTL makes re-mint cost bounded; spec US-6 AS-2 documents the FPR as acceptable. The mobile client already handles 401-replay → re-mint via `/v1/session/start`. |
| **R-6 — fastify-sse-v2 ^4 plugin drift** (a future bump breaks Fastify-5 integration) | Low | Low | Pin to `^4` per `architecture.md §3`. Smoke test in this feature: register the plugin, assert the server boots and accepts an SSE-shaped route definition (no consumer, just the registration sanity check). |
| **R-7 — F-G-01/02/03 scaffold gaps left unresolved** (typecheck silently passes today because the stub never imports shared-types or `better-sqlite3`) | Certain at slice 1 | High (blocks every subsequent slice) | **Slice 1 explicitly carries the three scaffold-gap fixes** as the first three actions — see Slice Preview §S1. The intent calls these out as prerequisite work, not "while I'm here" cleanups. |
| **R-8 — `genReqId` defaults to non-UUID-v7** (research F-G-11) | Certain until fixed | High (audit-log column violates `architecture.md §6.2`) | CC-3: add `uuid: ^11` runtime dep + wire `genReqId: () => uuidv7()` in the `Fastify(...)` constructor inside `buildServer()` (slice 1 deliverable). |
| **R-9 — `pnpm-lock.yaml` parse drift** (dep-allowlist parser breaks on a future pnpm format bump) | Low | Medium | The dep-allowlist gate uses `js-yaml` (a Node-side YAML reader; non-banned) and reads the workspace-scoped portion of `pnpm-lock.yaml`. If pnpm format changes, the test fails loudly — better than silently passing. Documented in `docs/runbooks/secrets.md`'s sibling section. |

---

## Slice Preview (~6 vertical slices — Structure phase will firm up)

> The spec's `project-manifest.yaml feature_graph[003].estimated_slices = 6` is the working estimate. Story-level grouping below; Structure phase reorders if dependencies dictate.

- **S1 — Scaffold prerequisites + `buildServer()` factory + observability + `/health` (cheap) + AP-12 dep-allowlist CI gate.**
  - Closes F-G-01 (add `imaginary-friend-shared-types` workspace dep), F-G-02 (`@types/better-sqlite3`), F-G-03 (root `packageManager` field), F-G-11 (`genReqId` UUID v7 via `uuid@^11`).
  - Adds `src/server.ts`, `src/index.ts` (thin boot), `src/plugins/observability.ts`, `src/plugins/request-id.ts`, `src/routes/health.ts` (cheap variant only), `src/schemas/config.ts`.
  - Adds the AP-12 dep-allowlist test (CC-9) so every later slice runs through the gate.
  - Adds the no-transcript-bytes-in-logs CI gate (reviewer SR-002) so every later slice runs through it.
  - Adds `.env.example`.
  - **Why first:** R-7 + R-1 + R-8 mitigations are all gated on this slice; without them, nothing else compiles or stays AP-12-clean.

- **S2 — Audit-log plugin + `better-sqlite3` setup + `onResponse` hook + retention job.**
  - Adds `src/plugins/audit-log.ts`, `src/schemas/audit-row.ts`, `src/schemas/latency-marker.ts`, `src/lib/latency-histogram.ts`.
  - WAL + `auto_vacuum=INCREMENTAL` set **before** `CREATE TABLE`.
  - Global `onResponse` hook; nightly retention `DELETE` + `incremental_vacuum`.
  - Covers spec US-3, US-4, US-10 (the `recordLatency` primitive), NFR-5, NFR-7.

- **S3 — Bearer auth plugin + HMAC + nonce filter + `POST /v1/session/start`.**
  - Adds `src/plugins/auth.ts`, `src/lib/hmac.ts`, `src/lib/nonce-filter.ts`, `src/lib/bearer-hash.ts`, `src/schemas/ephemeral-token-claim.ts`, `src/schemas/session-start-envelope.ts`, `src/routes/session.ts` (start endpoint only).
  - Covers spec US-1 (start path), US-7 (config load — extends S1's config schema).
  - Isolated vitests for `hmac`, `nonce-filter`, `bearer-hash` (§3a candidates).

- **S4 — `POST /v1/session/refresh` + dual-secret rotation + replay protection.**
  - Extends `routes/session.ts` and `plugins/auth.ts` with the refresh path.
  - Covers spec US-1 (refresh + replay), US-6 (nonce bloom), US-8 (dual-secret window).
  - Adds `docs/runbooks/secrets.md` at monorepo root (spec FR-12).

- **S5 — Rate-limit plugin + 429 contract + ephemeral voiding + `X-Session-Id` header wire.**
  - Adds `src/plugins/rate-limit.ts`. Three key generators (`bearer`, `session_id` via header (CC-2), `ip`), per-route registration on `/v1/session/*` (and prepared for `/v1/turn` in 007).
  - Custom `errorResponseBuilder` emits `{ refusal_reason: RefusalReason.rate_limit, retry_after_seconds }` and triggers `voidEphemeral(session_id)`.
  - Covers spec US-2, US-9 (continued — uses RefusalReason), FR-4, NFR-9 (env-tunable budgets).
  - Adds the `refusal-reason-source.test.ts` CC-7 gate (AST source-scan; scope = `refusal_reason` literals only — `error`-field literals on 401 envelopes are excluded by design per amended CC-7).

- **S6 — `GET /health/deep` (ops-gated) + SSE plugin smoke test + bearer-extractability posture marker + boot redaction.**
  - Adds `src/routes/health.ts` (`/health/deep` variant), `src/plugins/sse.ts` (register only; smoke-test asserts boot success + an SSE-shaped route definition does not throw).
  - Wires CC-8 boot posture marker and the production-mode warn line (spec NFR-4).
  - Final pass on boot redaction (`<set>` markers only) per spec NFR-3 / US-7.
  - Final supertest pass against the full `Success Criteria` checklist.

**Cross-slice constraint:** every slice runs the AP-12 dep-allowlist test (added in S1) and a full vitest typecheck. Slice 6 is the integration / acceptance pass; no new architectural decisions land there.

---

## Open Questions

- **OQ-INTENT-01 — Reanimated 4 / Animation cue (`architecture.md §10 OQ-09`)** — not applicable to this feature; flagged only to confirm 003 introduces no animation-cue dispatcher work.
- **OQ-INTENT-02 — Sentry-analytics-mode exact rule in the dep-allowlist.** Spec US-9 says "a sentry package configured in analytics-mode" is banned but does not define "analytics-mode" precisely. This intent's CC-9 treats `@sentry/node` without `tracesSampleRate` as acceptable; the exact predicate is deferred to slice 1's implementation. Reviewers should confirm.
- **OQ-INTENT-03 — `X-Session-Id` header coordination with 007.** CC-2 commits the gateway side; sibling feature 007 (`/v1/turn` streaming proxy) must mirror the body `session_id` into the header in the mobile request builder. Flagged for 007's Clarify phase. Not blocking 003.

---

## Reviewer Findings

### Two-stage gate result (autopilot)

- **code-review:** ✅ clean — 0 findings. All plugin APIs and module shapes verified against installed `node_modules`.
- **spec-review:** 3 high (addressed via in-place patches below), 2 medium, 2 low. **All high findings resolved by direct intent.md amendments before proceeding to Structure phase, per SUBAGENTS.md §8 retry-once rule.**

### High (addressed in-place)

| ID | Location | Resolution |
|---|---|---|
| **SR-001** | §Gap Analysis line 70 + CC-5 | Audit-row schema extended with `kind` enum (7 values) + optional `key_class` enum (4 values). Required by P1 acceptance scenarios US-1 AS-2/AS-4 and US-2 AS-1/AS-2. |
| **SR-002** | §Gap Analysis (new bullet) + Slice S1 | Added CI deliverable `tests/no-transcript-bytes-in-logs.test.ts` — scans `apps/gateway/src/**/*.ts` for `audio_b64`/`transcript`/`frame_b64` in `pino`/`request.log` calls; ships in slice 1. |
| **SR-003** | CC-9 | Allowlist widened: `amplitude-js` → `amplitude` (bare name + `@amplitude/*`); `@segment/analytics-*` → `@segment/*` (entire scope). Closes AP-12 regression surface. |

### Medium (informational; carried to Plan)

| ID | Location | Note |
|---|---|---|
| **SR-004** | CC-1 §Full §7 budget enumeration | Full §7 budget table added inline. Plan phase translates each row into a per-key `@fastify/rate-limit` registration; 1000/session hard cap implemented via cumulative audit-log read-side counter. |
| **SR-005** | CC-2 + OQ-INTENT-03 | `/v1/session/start` no-session-id-key exception added; `X-Session-Id` wire-contract item formally hand-off to 007 Clarify gate (project orchestrator carries this in `project-manifest.yaml` cross-feature notes). |
| **CR-002** (own) | CC-9 | Sentry-analytics-mode exact rule remains deferred to slice 1 implementation; acceptable per autopilot policy. |

### Low (acknowledged)

| ID | Location | Note |
|---|---|---|
| **SR-006** | CC-8 | Boot-log field set fully enumerated (`build_id`, `node_version`, `fastify_version`, `model_ids`, `bearer_extractability_posture`, 5× `<set>` markers). |
| **SR-007** | §Gap Analysis line 79 (`src/index.ts`) | Conditional dotenv-load behavior + `"loaded .env (dev only)"` warn-line spelled out. |
| **CR-003** (own) | §CC-3 / R-8 | New `uuid@^11` runtime dep acknowledged; not an analytics SDK; AP-12-clean. |
| **CR-004** (own) | §Affected Repositories | `docs/runbooks/secrets.md` cross-touch acknowledged; called out in spec FR-12. |

---

### Plan-phase reviewer pass (autopilot, retry-once)

A subsequent code-review of the Plan artifact surfaced one CRITICAL finding plus seven MAJOR / MINOR findings (spec-review F-1..F-10) that were resolved by surgical in-place edits to `intent.md`, `plan.md`, `tasks.md`, `contracts/session-api.yaml` per SUBAGENTS.md §8 retry-once.

| ID | Severity | Location | Resolution |
|---|---|---|---|
| **CR-PLAN-CRIT-1** | CRITICAL | OpenAPI 401 envelopes ↔ `RefusalReason` enum mismatch (`packages/shared-types/src/primitives.ts:14-24` does NOT contain `auth_invalid` / `auth_replay`) | **Architectural amendment without extending touch zone.** CC-7 wording rewritten above: 401 envelopes use a gateway-local `error` field (`auth_invalid` \| `auth_replay`); 429 keeps `refusal_reason: "rate_limit"` from `RefusalReason`. `contracts/session-api.yaml` updated. CI gate `tests/refusal-reason-source.test.ts` scope restricted to `refusal_reason` strings (added as task **T-S5-14**). `packages/shared-types/` is NOT modified. |
| **SR-PLAN-F-1** | BLOCKER | T-S5-XX missing | Added **T-S5-14** `refusal-reason-source.test.ts` (TS-AST source-scan, adapted to new CC-7 scope). |
| **SR-PLAN-F-2** | MAJOR | bearer 30-day cap untested | Added **T-S5-15** `rate-limit-bearer-30d.test.ts` (5001st req in 30d → 429 + audit `key_class: bearer_30d`; vitest fake timers). |
| **SR-PLAN-F-3** | MAJOR | env-override caps untested | Added **T-S5-16** `rate-limit-env-override.test.ts` (`RATE_LIMIT_BEARER_DAILY=100` + `RATE_LIMIT_BEARER_30D=1000` honored — spec US-2 AS-5 / NFR-9). |
| **SR-PLAN-F-4** | MAJOR | retention behaviour untested | Added **T-S2-10** `audit-retention.test.ts` (30d cutoff; `investigation_hold=1` preserved; deletion-count `pino.info`; `PRAGMA incremental_vacuum` shrinks file). |
| **SR-PLAN-F-5** | MAJOR | best-effort audit untested | Added **T-S2-11** `audit-write-failure-best-effort.test.ts` (forced DB failure → 200; counter increments; pino `error`). |
| **SR-PLAN-F-6** | MAJOR | latency-line shape untested | Added **T-S2-12** `latency-log-line.test.ts` (4 fields present; absent → `null`, never omitted — spec NFR-6). |
| **SR-PLAN-F-7** | MAJOR | production-mismatch warn untested | Added **T-S6-09** `boot-log-production-mismatch.test.ts` (`NODE_ENV=production` + non-matching `FLY_APP_NAME` → warn line with key `production_environment_mismatch` — spec NFR-4). |
| **SR-PLAN-F-8** | MAJOR | retention default wrong (14d in plan vs 30d in spec) | `plan.md` §S2 + `tasks.md` T-S2-05 fixed: `pruneOlderThan(db, days=30)`. Spec is authoritative. |
| **SR-PLAN-F-9** | MINOR | health-cheap rate-limit-exempt untested | Added **T-S1-16** `health-cheap-no-ratelimit.test.ts` (100 rapid `/health` → none 429; proves `{ config: { rateLimit: false } }`). |
| **SR-PLAN-F-10** | MINOR | T-S2-01 column list incomplete | Expanded T-S2-01 description to enumerate all §6.2 columns explicitly. |
| **CR-PLAN-MED-1** | MEDIUM | better-sqlite3 API pitfall | Added a code-style note to plan.md §S2: `db.pragma('incremental_vacuum')` (NOT `db.incremental_vacuum()` — no such method). |

**Net effect on tasks:** +8 new tasks; total 65 → **73**. P1 71, P2 2. `review-gates.yaml` `gates.plan` block updated to `status: passed`.
