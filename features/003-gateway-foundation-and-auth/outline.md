# Implementation Outline: Gateway Foundation & Auth (003)

**Created:** 2026-05-10
**Based on:** `spec.md`, `CONTEXT.md`, `research.md`, `CONTEXT.research-vocabulary.md`, `intent.md`
**Architecture anchors:** `architecture.md` §3 (tech stack), §6.2 (audit-log schema), §7 (cross-cutting: auth, rate limits, ephemeral token, F-M-06, voice-data minimisation, AP-12)
**Manifest:** `project-manifest.yaml` → `feature_graph[003].estimated_slices = 6`
**Reviewer-amended intent inputs:** SR-001 (audit-row `kind` + `key_class`), SR-002 (no-transcript-bytes CI gate ships in S1), SR-004 (full §7 budget table — 60/min + 200/hour + 1000/session cumulative for `session_id`; 500/day + 5000/30d for `bearer`; 30/min for `ip`).

---

## Slice Strategy

Six vertical slices in dependency order, each end-to-end and independently verifiable through `pnpm --filter imaginary-friend-gateway test`. The slicing follows three rules pulled from intent §Slice Preview and §Risks:

1. **Walking-skeleton first.** S1 ships the smallest end-to-end path (boot → `/health` → 200) AND the two policy CI gates (dep-allowlist for AP-12 / CC-9, no-transcript-bytes-in-logs for SR-002 / NFR-7) so every subsequent slice runs under them.
2. **Audit before auth.** S2 lands the `better-sqlite3` writer + `onResponse` hook before S3's auth plugin. Reason: spec US-1 AS-2 mandates that the **unauthorized `session_start` path writes an audit row with `kind: "session_start_unauthorized"`**. Auth cannot satisfy its spec ACs without the audit table already existing.
3. **Mint before refresh; refresh and rate-limit in parallel.** S3 lands `/v1/session/start` (mint-only path) so the integration test surface is real. S4 (refresh + dual-secret + replay) and S5 (rate-limit + 429 contract) then run in parallel because S5 consumes only the **already-shipped** `voidEphemeral` seam in `plugins/auth.ts` (added in S3) and never touches the refresh route handler. The single overlap point (`plugins/auth.ts`) is bounded to **adjacent edits, not shared lines** — see S4/S5 risk callouts.

Each slice has six prerequisites from the spec's Success Criteria checklist that must be green before the slice closes; cumulatively those checks form the feature's acceptance bar. Slice 6 is an integration-only pass — no new architectural decisions.

---

## Slices Overview

| Slice | Name | Stories (P1/P2) | Effort | Depends On | Parallelizable | Automation | Automation Reason |
|---|---|---|---|---|---|---|---|
| S1 | scaffold-prereqs-bootstrap-observability-health-cheap-ci-gates | US-4, US-5 (cheap half), US-7, US-9, NFR-1, NFR-3, NFR-6, NFR-7, NFR-8 | M | — | false | HITL | Touches monorepo-root `package.json`, ships two policy CI gates (AP-12 + no-transcript), establishes UUID-v7 audit-id invariant — every later slice depends on these boundaries holding. |
| S2 | audit-log-plugin-and-retention | US-3, US-4, US-10, NFR-5, NFR-6, NFR-7 | M | S1 | false | HITL | Realises `architecture.md §6.2` retention contract + best-effort `onResponse` semantics; PII/transcript boundary is enforced here; nightly `DELETE` is operator-observable. |
| S3 | bearer-auth-hmac-nonce-session-start | US-1 (start path), US-6 (filter wiring), US-7 (secret loading) | L | S1, S2 | false | HITL | Security-critical: HMAC composition, bearer constant-time match, nonce bloom filter, unauthorized-path audit row (`kind: "session_start_unauthorized"`). |
| S4 | session-refresh-dual-secret-replay | US-1 (refresh + replay), US-6, US-8 | M | S3 | true (with S5) | HITL | Dual-secret rotation + replay-rejection are spec-defined security gates; SR-001 `kind: "ephemeral_replay_rejected"` audit row is asserted by P1 AS. Runbook `docs/runbooks/secrets.md` is operator-facing. |
| S5 | rate-limit-plugin-429-contract-x-session-id | US-2, US-9 (continued), FR-4, FR-5, FR-14, NFR-9 | L | S2, S3 | true (with S4) | HITL | F-M-06 named compensating control; six §7 budgets including cumulative-via-audit 1000/session cap; voids ephemeral on 429; CC-2 `X-Session-Id` header wire-contract item flagged for sibling 007. |
| S6 | health-deep-sse-smoke-posture-marker | US-5 (deep half), US-7 (boot redaction), NFR-3, NFR-4, R-6 | M | S1, S2, S3, S5 | false | HITL | Bearer-extractability posture marker (CC-8) is the in-flight auditable F-M-06 mitigation; ops-bearer separation is principle-of-least-privilege; full Success-Criteria acceptance pass. |

---

## Slices

### Slice S1 — Scaffold prereqs · `buildServer()` · observability · `/health` (cheap) · CI gates

#### Slice goal
Land the walking skeleton: a Fastify ^5 server that boots, exposes `GET /health`, emits structured `pino` JSON logs with UUID-v7 request-id correlation, and refuses to merge if any banned analytics SDK or transcript-byte log-format string appears in the gateway tree.

#### User-visible behavior
After S1, `pnpm --filter imaginary-friend-gateway dev` starts the server; `curl localhost:3000/health` returns `{"status":"ok"}` with no DB touch and ≤ 5 ms p95 (NFR-1). CI fails fast if a new PR adds `mixpanel`, `@amplitude/*`, `@segment/*`, `firebase-analytics`, `posthog-*`, `heap-api`, or a Sentry-analytics-mode dep to `apps/gateway/package.json`. CI also fails if any `audio_b64` / `transcript` / `frame_b64` identifier appears inside a `pino` / `request.log` call argument in `apps/gateway/src/**`.

#### Spec ACs satisfied
- **US-4 AS-1** (every log line carries `request_id`, `session_id` (where known), `route`).
- **US-4 AS-3** (CI grep gate fails on transcript bytes in log-format strings) — **NEW per SR-002, ships here not S6**.
- **US-5 AS-1** (`/health` returns `{status:"ok"}` in ≤ 5 ms p95, no DB, rate-limit-exempt).
- **US-7 AS-2** (boot log records `build_id`, `node_version`, `fastify_version`, `model_ids`, never secret values — boot-skeleton form; full §CC-8 field set lands in S6).
- **US-7 AS-3** (conditional dotenv-load; `loaded .env (dev only)` warn line).
- **US-9 AS-1, AS-2** (dep-allowlist CI check fails on banned analytics SDKs; passes on the current resolution).
- **NFR-1** (`/health` p95 budget).
- **NFR-3** (boot redaction `<set>` markers in the skeleton boot line).
- **NFR-6** (latency-marker `null`-permitted shape lands here as the schema stub; emission lands S2).
- **NFR-7** (no transcript bytes in log-format strings — realised as the grep gate).
- **NFR-8** (AP-12 dep-allowlist).

#### Files added / modified
- **Added** `apps/gateway/src/server.ts` — exported `buildServer(opts: ServerOpts): FastifyInstance` factory. Pure construction (no `listen()`). Registers in order: pino logger (via `loggerInstance`), `genReqId: () => uuidv7()` (CC-3), request-id propagation (Fastify's built-in `childLoggerFactory` covers this — no new plugin needed at S1).
- **Added** `apps/gateway/src/plugins/observability.ts` — `pino` config helper; `recordLatency(marker, ms, request_id)` placeholder (no histogram wiring yet — that lands S2). Exports `withRequestLog(app)` if any extra binding is needed beyond Fastify's default.
- **Added** `apps/gateway/src/routes/health.ts` — `GET /health` handler (cheap; `{ status: "ok" }`; per-route `{ config: { rateLimit: false } }`; no auth; no DB). The `/health/deep` variant is **stubbed as `501 Not Implemented`** so the route shape is registered but the deep handler is owned by S6. (Alternative: leave `/health/deep` un-mounted in S1 and add in S6. **Decision: stub-with-501** so S5 can register the rate-limit per-route override without a forward dependency on S6.)
- **Added** `apps/gateway/src/schemas/config.ts` — zod env-schema covering `OPENAI_API_KEY`, `GATEWAY_BEARER`, `GATEWAY_TOKEN_HMAC_SECRET`, `GATEWAY_TOKEN_HMAC_SECRET_PREVIOUS?`, `OPS_BEARER`, `AUDIT_DB_PATH?`, `RATE_LIMIT_BEARER_DAILY?`, `RATE_LIMIT_BEARER_30D?`, `PORT?`, `NODE_ENV?`, `DEBUG_AUDIT_TRANSCRIPTS?`, `FLY_APP_NAME?`, `LOG_LEVEL?`. Fail-fast on missing required vars (spec FR-11).
- **Added** `apps/gateway/src/schemas/latency-marker.ts` — zod schema for the four named markers with `null`-permitted shape (NFR-6). Type-only export at S1; emission wiring lands S2.
- **Modified** `apps/gateway/src/index.ts` — rewritten from the 27-line stub into the thin boot file: conditional `dotenv/config` import (SR-007: only if `NODE_ENV !== "production"`, emit `"loaded .env (dev only)"` warn), parse env via `schemas/config.ts`, `await buildServer({...})`, `app.listen({ port, host: "0.0.0.0" })`, SIGTERM → `app.close()` graceful shutdown.
- **Modified** `apps/gateway/package.json` — add `imaginary-friend-shared-types: workspace:*` (closes F-G-01), `@types/better-sqlite3: ^7.6` devDep (closes F-G-02; **landing in S1 not S2** so the type bind is in place before S2 imports `Database`), `uuid: ^11` runtime dep (CC-3 / F-G-11), `js-yaml: ^4` + `@types/js-yaml` devDep (for the dep-allowlist parser). Optionally add `start: node dist/index.js` (low; nice-to-have).
- **Modified** root `D:\Repos\imaginary-friend\package.json` — add `packageManager: "pnpm@9.x.y"` field, where `x.y` matches `pnpm --version` at execution time (closes F-G-03). **This is the only root-`package.json` edit in the whole feature.**
- **Added** `apps/gateway/.env.example` — lists every env var from `schemas/config.ts` with `<set>` placeholders (closes research F-G-12).
- **Added** `apps/gateway/tests/health-cheap.test.ts` — supertest: `/health` returns 200 + `{status:"ok"}` in ≤ 5 ms over 10 iterations (NFR-1 micro-benchmark).
- **Added** `apps/gateway/tests/boot-redaction.test.ts` — captures the boot log line and asserts no secret value appears; `<set>` markers are present in the field positions defined by CC-8 (skeleton form — full enumeration in S6).
- **Added** `apps/gateway/tests/dep-allowlist.test.ts` — reads `pnpm-lock.yaml` via `js-yaml`, walks the gateway's resolved deps, fails on any name in the banned list (SR-003 widened: `mixpanel`, `amplitude` + `@amplitude/*`, `@segment/*` whole scope, `firebase-analytics`, `posthog-node`, `posthog-js`, `heap-api`, `@sentry/*` configured in analytics mode — Sentry rule defers exact predicate to test code per CC-9).
- **Added** `apps/gateway/tests/no-transcript-bytes-in-logs.test.ts` — **NEW SR-002 deliverable.** Walks `apps/gateway/src/**/*.ts`, parses each file's AST (or regex over template-literal / string-concatenation arguments to `pino`/`request.log.*`/`app.log.*` calls), fails the build on any hit for `audio_b64`, `transcript`, or `frame_b64`. Passes on the S1 source tree.

#### External deps to install
- **Runtime (gateway):** `uuid@^11` (UUID v7 via `v7()`).
- **Dev (gateway):** `@types/better-sqlite3@^7.6`, `js-yaml@^4`, `@types/js-yaml@^4`.
- **Workspace edge (gateway):** add `imaginary-friend-shared-types: workspace:*` to gateway deps.
- **Root:** none (only the `packageManager` field is added — not a dep install).

#### Checkpoint criteria
- [ ] `pnpm install` at repo root succeeds (no peer-dep red lines that weren't already there).
- [ ] `pnpm --filter imaginary-friend-gateway build` succeeds (tsup bundle to `dist/`).
- [ ] `pnpm --filter imaginary-friend-gateway typecheck` passes against `imaginary-friend-shared-types` (`RefusalReason` resolvable; closes F-G-01).
- [ ] `pnpm --filter imaginary-friend-gateway test` passes — `health-cheap.test.ts`, `boot-redaction.test.ts`, `dep-allowlist.test.ts`, `no-transcript-bytes-in-logs.test.ts` all green.
- [ ] `pnpm turbo run test --filter=imaginary-friend-gateway` from repo root works (`packageManager` field is honoured; closes F-G-03).
- [ ] Manual smoke: `pnpm --filter imaginary-friend-gateway dev` boots, `curl localhost:3000/health` → `200 {"status":"ok"}`, boot log shows `request_id`-bound child logger fields and `<set>` markers (no secret values).
- [ ] `pnpm-lock.yaml` is committed and lockfile diff is small and explainable (only the new entries).
- [ ] Negative test: temporarily adding `posthog-node` to gateway deps causes `dep-allowlist.test.ts` to fail (verified once, then reverted).

#### Context-management note
- **Feed forward to S2:** `intent.md §Gap Analysis` (audit-log row), `architecture.md §6.2`, `outline.md` S1 + S2 sections, the new `schemas/config.ts` (so S2 sees `AUDIT_DB_PATH`).
- **Can drop after S1:** the deep details of `js-yaml` lock parsing and the `dep-allowlist` banned list — once the gate is green it runs on every CI invocation without further attention.
- **Carry forever:** the `buildServer()` plugin-registration order (it locks the lifecycle hook sequence every subsequent slice depends on).

#### Risks
- **R-S1.1 — `packageManager` field mismatch at the root.** If the developer's local `pnpm --version` differs from the value chosen, Corepack rejects later `pnpm` invocations. **Mitigation:** read `pnpm --version` on the implementation machine first; commit the exact value; the runbook (S4) documents how to bump.
- **R-S1.2 — `uuid@^11` import shape.** `uuid@11.x` exports `v7()` as a named ESM export; under NodeNext + strict, the wrong import (`import { v7 } from "uuid"` vs default-only) can break typecheck. **Mitigation:** import as `import { v7 as uuidv7 } from "uuid"` per the package's own type declarations; verified shape lives in `intent.md §CC-3`.
- **R-S1.3 — AST-walking the no-transcript-bytes test.** Regex-only scanning over `pino`/`request.log` call arguments can false-positive on innocent comments mentioning `transcript`. **Mitigation:** restrict the matcher to **template-literal contents inside a CallExpression argument list whose callee text matches `^(pino|app\.log|request\.log|reply\.log)\..*$`**. Tests include three deliberately-passing comment cases and three deliberately-failing in-string cases.
- **No prior-slice dependency:** S1 has no prior slice; it depends only on the existing scaffold (`apps/gateway` exists, deps installed at the right majors per research §1).

---

### Slice S2 — Audit-log plugin · WAL/auto_vacuum · `onResponse` hook · retention job

#### Slice goal
Open the `better-sqlite3` audit DB at boot, register the global `onResponse` hook that writes one row per request, schedule the nightly retention `DELETE` + `incremental_vacuum`, and surface failure counters that S6's `/health/deep` will later read.

#### User-visible behavior
After S2, every request through the server — including the still-unauthenticated `/health` — emits exactly one row into `apps/gateway/data/audit.sqlite`. The row carries `request_id` (UUID v7 from S1), `session_id` (null at this slice since auth lands S3), `ts_received`, `latency_ms.end_to_end`, `error?`, `investigation_hold: 0`, **and the new SR-001 columns `kind` (defaults to `"request_completed"` or `"request_error"`) and `key_class` (null)**. A test harness can read the SQLite file directly and assert the row is present. The nightly retention job (or its test-mode trigger) deletes rows older than 30 days and runs `PRAGMA incremental_vacuum`.

#### Spec ACs satisfied
- **US-3 AS-1** (one audit-log row per request with §6.2 fields + no transcript text in default builds).
- **US-3 AS-2** (nightly retention `DELETE WHERE ts_received < now() - 30d`; atomic; deletion-count logged; `investigation_hold=1` rows exempted).
- **US-3 AS-3** (write-failure path: log at `error`, increment `audit_write_failures_total`, original request still succeeds — NFR-5).
- **US-4 AS-2** (`request.completed` log line carries the four latency markers, absent markers as `null`; NFR-6).
- **US-10 AS-1** (`recordLatency(marker, ms, request_id)` lands in `pino` + in-memory 1h-rolling histogram; histogram is readable but not yet surfaced via `/health/deep` — that wire happens in S6).

#### Files added / modified
- **Added** `apps/gateway/src/plugins/audit-log.ts` — Fastify plugin: opens `Database(AUDIT_DB_PATH)`, runs `db.pragma('journal_mode = WAL')` then `db.pragma('auto_vacuum = INCREMENTAL')` **before** `CREATE TABLE IF NOT EXISTS audit (...)`. Decorates `app.auditLog.write(row)` and `app.auditLog.failureCounter()`. Registers a global `onResponse` hook that captures `reply.statusCode`, computes `latency_ms.end_to_end = now - ts_received_at_onRequest`, constructs the row, and best-effort `INSERT`s. Schedules the retention job via `setInterval(24h)` for production or a test-mode `runRetentionNow()` exposed under `NODE_ENV !== 'production'`. Adds a graceful-shutdown hook (`app.addHook('onClose', () => db.close())`).
- **Added** `apps/gateway/src/schemas/audit-row.ts` — zod schema for the §6.2 row shape extended with **SR-001 columns**: `kind: z.enum(['session_start','session_start_unauthorized','session_refreshed','ephemeral_replay_rejected','rate_limit_breach','request_completed','request_error'])`, `key_class: z.enum(['session_id','bearer_daily','bearer_30d','ip']).optional()`. Required fields per §6.2: `request_id` (UUID v7), `session_id?` (null at S2 since no auth), `ts_received` (IsoTimestamp), `model_id?`, `input_moderation?`, `output_moderation?`, `refusal_reason?` (from `RefusalReason` shared-types), `latency_ms` (object with four `number | null` markers), `error?`, `investigation_hold: number` (default 0).
- **Added** `apps/gateway/src/lib/latency-histogram.ts` — in-memory 1h rolling histogram per marker (`stt`, `llm_ttft`, `tts_first_audio`, `end_to_end`); exposes `record(marker, ms)`, `snapshot(): { [marker]: { p50, p95 } }`. Constructor takes a `now()` callback for deterministic vitest fakes.
- **Modified** `apps/gateway/src/plugins/observability.ts` — wire `recordLatency(marker, ms, request_id)` to (a) emit a `request.log.info({ marker, ms }, 'latency')` line and (b) call `latencyHistogram.record(marker, ms)`. The `onResponse` audit hook calls `recordLatency('end_to_end', ...)` automatically.
- **Modified** `apps/gateway/src/server.ts` — register `plugins/audit-log.ts` after `plugins/observability.ts` and before any route registration (intent §CC-1 plugin order).
- **Added** `apps/gateway/src/scripts/run-retention.ts` (or `apps/gateway/scripts/run-retention.mjs`) — operator-invocable retention job for manual triggering; the in-process scheduler calls the same exported function.
- **Added** `apps/gateway/data/.gitkeep` — ensure the directory exists for the DB file (and add `apps/gateway/data/*.sqlite*` to `.gitignore`).
- **Added** `apps/gateway/tests/audit-row-written.test.ts` — supertest: `GET /health` → assert exactly one row in `audit.sqlite` with `kind: "request_completed"`, `latency_ms.end_to_end` non-null, `request_id` UUID v7.
- **Added** `apps/gateway/tests/audit-write-failure-best-effort.test.ts` — force the DB into a write-failure mode (e.g., chmod the file read-only, or inject a sentinel `db.prepare` that throws); assert: response is still 200, `audit_write_failures_total` increments, `pino` error line is emitted.
- **Added** `apps/gateway/tests/audit-retention.test.ts` — insert rows with ages 5d/29d/31d/60d; call `runRetentionNow()`; assert: rows ≤ 30d remain, `investigation_hold=1` rows always remain regardless of age, deletion count log line is emitted, `PRAGMA incremental_vacuum` reduces page count.
- **Added** `apps/gateway/tests/latency-histogram.test.ts` — isolated vitest with fake time: insert known samples, assert p50/p95; assert window rolls correctly at 1h boundary.

#### External deps to install
- **None.** `better-sqlite3@^12.9.0` is already installed (research §1); `@types/better-sqlite3` was added in S1.

#### Checkpoint criteria
- [ ] `pnpm --filter imaginary-friend-gateway build` succeeds.
- [ ] `pnpm --filter imaginary-friend-gateway test` passes — all S1 tests still green AND `audit-row-written`, `audit-write-failure-best-effort`, `audit-retention`, `latency-histogram` green.
- [ ] `audit.sqlite` is created on first boot with `journal_mode=wal` and `auto_vacuum=2` (INCREMENTAL); verifiable via `db.pragma('journal_mode', { simple: true })` and `db.pragma('auto_vacuum', { simple: true })`.
- [ ] `request.completed` log line shape: includes `request_id`, `route`, `status_code`, `latency_ms: { stt: null, llm_ttft: null, tts_first_audio: null, end_to_end: <number> }` (NFR-6 stable schema — absent markers as `null`, not omitted).
- [ ] No-transcript-bytes-in-logs CI gate still passes (the new `audit-log.ts` and `observability.ts` files are AST-scanned by the S1 gate on every test run).
- [ ] AP-12 dep-allowlist still passes — `better-sqlite3` is not on the banned list.

#### Context-management note
- **Feed forward to S3:** `outline.md` S3 + intent §CC-4 (HMAC dual-secret), §CC-5 (audit-row `kind` enum values that S3 must emit — `session_start`, `session_start_unauthorized`), the new `schemas/audit-row.ts` (S3 imports the `Kind` enum).
- **Can drop after S2:** the WAL / auto_vacuum pragma ordering details and the retention-job scheduling logic — once the plugin is registered, it runs invisibly.
- **Carry forever:** the `app.auditLog.write(row)` decorator interface — every later slice writes audit rows through it.

#### Risks
- **R-S2.1 — WAL + `auto_vacuum=INCREMENTAL` ordering.** Per better-sqlite3 docs, `auto_vacuum` must be set **before** the first `CREATE TABLE` or it has no effect. **Mitigation:** the plugin's `init()` order is: open DB → `journal_mode=WAL` → `auto_vacuum=INCREMENTAL` → `CREATE TABLE IF NOT EXISTS`. Test asserts `db.pragma('auto_vacuum', {simple: true}) === 2` on a fresh DB.
- **R-S2.2 — `onResponse` hook fires for SSE-hijacked responses.** Research §4.2 confirms `reply.hijack()` (called by `reply.sse(...)` in 004/007) does not bypass `onResponse`. **Mitigation:** documented invariant in `intent §Data Flow`; an SSE smoke test in S6 will confirm an audit row is still written for an SSE-shaped response.
- **R-S2.3 — Retention-job runs in test mode and trashes the dev DB.** **Mitigation:** the scheduler runs only under `NODE_ENV === 'production'`; tests use `runRetentionNow()` against an in-memory `:memory:` DB or a tempfile-rooted DB (under `apps/gateway/tests/.tmp/` which is gitignored).
- **R-S2.4 — `kind` enum mismatch in S3.** S3 emits `kind: "session_start_unauthorized"` audit rows; if the enum value doesn't match the literal string in `audit-row.ts`, the zod parse fails silently in best-effort mode and the row is dropped. **Mitigation:** S3 imports `Kind` from `schemas/audit-row.ts`, never a literal — enforced by the no-literal-refusal-reasons test pattern (extended to cover audit `kind` values in S5).
- **Cross-slice file-touch hazard:** none. S2 owns `plugins/audit-log.ts` and `lib/latency-histogram.ts` exclusively; later slices read through the decorator, not the file.

---

### Slice S3 — Bearer auth · HMAC · nonce filter · `POST /v1/session/start`

#### Slice goal
Ship the auth plugin (bearer-only verification on `onRequest`), the HMAC sign/verify primitives, the nonce bloom filter, and the `POST /v1/session/start` route — the mint half of the session handshake. Unauthorized starts write the SR-001-mandated audit row.

#### User-visible behavior
After S3, a client with `Authorization: Bearer <GATEWAY_BEARER>` can `POST /v1/session/start` and receive `{ ephemeral_token, ttl_seconds: 1800, server_time, session_id }` where the token verifies via HMAC-SHA-256 over `{bearer_hash, session_id, server_time, nonce}` keyed with `GATEWAY_TOKEN_HMAC_SECRET`. A client without (or with a wrong) bearer receives `401 { "refusal_reason": "auth_invalid" }` and an audit row is written with `kind: "session_start_unauthorized"`.

#### Spec ACs satisfied
- **US-1 AS-1** (`POST /v1/session/start` with valid bearer → 200 + HMAC-bound token + UUID-v7 `session_id`).
- **US-1 AS-2** (no/wrong bearer → 401 `auth_invalid` + audit row `kind: "session_start_unauthorized"`).
- **US-6 AS-2** (bloom filter false-positive UX — the filter is wired, FPR documented in tests).
- **US-7 AS-1** (missing required secret → fail-fast at boot; covered by S1's `schemas/config.ts` + S3's actual use of the secrets).
- **FR-2** (`POST /v1/session/start` endpoint behaviour).
- **FR-8** (in-memory nonce bloom filter, ~10k capacity, FPR ≤ 1%).
- **FR-14** (`RefusalReason.auth_invalid` imported from shared-types; no string literal).

#### Files added / modified
- **Added** `apps/gateway/src/lib/hmac.ts` — `signToken(claim, secret): string` (base64url-encoded `{payloadB64}.{macHex}` shape; HMAC-SHA-256), `verifyToken(token, secrets: string[]): { ok: true, claim } | { ok: false, reason }` (dual-secret loop accepts `[primary]` or `[primary, previous]` and returns the first success; constant-time comparison via `crypto.timingSafeEqual`).
- **Added** `apps/gateway/src/lib/nonce-filter.ts` — bloom filter wrapper: `add(nonce: string): void`, `seen(nonce: string): boolean`, `size(): number`, `pruneIfDue(): void`. Rolling 10-minute window via two alternating filters (current + previous); rotation on every `pruneIfDue()` call when `Date.now() - windowStart > 10 * 60_000`. Capacity ~10k, FPR ≤ 1% (k=7, m≈100k bits). Constructor takes a `now()` callback for vitest determinism.
- **Added** `apps/gateway/src/lib/bearer-hash.ts` — `sha256Hex(bearer: string): string` (returns the 64-char lower-case hex digest used as `bearer_hash` everywhere).
- **Added** `apps/gateway/src/schemas/ephemeral-token-claim.ts` — zod schema for `{ bearer_hash: string.length(64), session_id: uuid, server_time: IsoTimestamp, nonce: string }`. Used by `hmac.signToken` / `verifyToken` payload codec.
- **Added** `apps/gateway/src/schemas/session-start-envelope.ts` — zod schemas for request body (`{ client_caps: { cue_protocol_version: z.literal("1") } }`) and response body (`{ ephemeral_token, ttl_seconds, server_time, session_id }`).
- **Added** `apps/gateway/src/plugins/auth.ts` — Fastify plugin. On `onRequest` for `/v1/session/start`: constant-time bearer compare against `GATEWAY_BEARER`; on mismatch, write audit row `{ kind: "session_start_unauthorized", refusal_reason: RefusalReason.auth_invalid }` and reply `401 { refusal_reason: RefusalReason.auth_invalid }`. **Skips ephemeral-token verification on the `start` route** (no token yet). Exposes `app.auth.bearerOk(req): boolean`, `app.auth.voidEphemeral(session_id: string): void` (stub at S3 — full wiring lands S5 when rate-limit consumes it; the stub adds the session's most-recent nonce to the filter).
- **Added** `apps/gateway/src/routes/session.ts` — `POST /v1/session/start` handler only (the `refresh` handler is owned by S4). Generates `session_id = uuidv7()`, captures `server_time = new Date().toISOString()`, generates `nonce = randomBytes(16).toString('base64url')`, computes `bearer_hash = sha256Hex(GATEWAY_BEARER)`, calls `signToken(claim, GATEWAY_TOKEN_HMAC_SECRET)`, writes audit row `kind: "session_start"`, responds with `{ ephemeral_token, ttl_seconds: 1800, server_time, session_id }`. Adds the new nonce to the filter via `app.nonces.add(nonce)`.
- **Modified** `apps/gateway/src/server.ts` — register `plugins/auth.ts` after `plugins/audit-log.ts`; mount `routes/session.ts` with `app.register(sessionRoutes, { prefix: '/v1/session' })`.
- **Added** `apps/gateway/tests/lib/hmac.test.ts` — isolated vitest: sign+verify round-trip; primary-only verify; dual-secret verify (primary fail → previous match → success); malformed-token rejection; tampered-payload rejection; tampered-mac rejection.
- **Added** `apps/gateway/tests/lib/nonce-filter.test.ts` — isolated vitest with fake time: add+seen happy path; FPR ≤ 1% over 10k synthetic nonces; window rotation at 10-minute boundary removes old nonces.
- **Added** `apps/gateway/tests/lib/bearer-hash.test.ts` — isolated vitest: known-vector test (RFC 4231-style fixture for SHA-256 hex output).
- **Added** `apps/gateway/tests/session-start.test.ts` — supertest: 200 happy path (valid bearer → token verifies via `verifyToken([HMAC_SECRET])`); 401 no-bearer; 401 wrong-bearer; 401 `auth_invalid` body shape; audit row `kind: "session_start"` on 200; audit row `kind: "session_start_unauthorized"` on 401; `session_id` is UUID v7.
- **Added** `apps/gateway/tests/refusal-reason-source.test.ts` — TS-AST scan of `apps/gateway/src/routes/**/*.ts` and `apps/gateway/src/plugins/**/*.ts`; fails if any string literal matching `RefusalReason.options` appears outside an import from `imaginary-friend-shared-types` (CC-7 pre-stage; full scope in S5).

#### External deps to install
- **None.** `crypto` is built-in; the bloom filter is a small hand-rolled implementation (or a tiny dep — see decision below). `uuid` is already installed in S1.
- **Decision: hand-roll the bloom filter, do not add a new dep.** Reasons: (1) bloom filter is ~40 lines of code; (2) every npm bloom-filter package adds an AP-12 audit-surface (none are on the banned list, but every dep we add is a future regression risk); (3) the FPR/capacity tuning is deterministic and well-known. Documented in `lib/nonce-filter.ts` header.

#### Checkpoint criteria
- [ ] `pnpm --filter imaginary-friend-gateway build` succeeds.
- [ ] `pnpm --filter imaginary-friend-gateway test` passes — all S1+S2 tests green AND every new test green.
- [ ] Manual: `curl -X POST localhost:3000/v1/session/start -H "Authorization: Bearer $GATEWAY_BEARER"` → 200 with valid token; `curl -X POST localhost:3000/v1/session/start` (no header) → 401 `{"refusal_reason":"auth_invalid"}`.
- [ ] Direct SQLite read after the two curls above: two audit rows present, one `kind: "session_start"`, one `kind: "session_start_unauthorized"`.
- [ ] AP-12 dep-allowlist still green; no-transcript-bytes-in-logs still green (the new `auth.ts` / `routes/session.ts` are AST-scanned).
- [ ] Isolated lib tests achieve ≥ 95% line coverage of `lib/hmac.ts`, `lib/nonce-filter.ts`, `lib/bearer-hash.ts` (the three security-sensitive units).

#### Context-management note
- **Feed forward to S4:** `outline.md` S4 + S5, intent §CC-4 (dual-secret rotation), the new `lib/hmac.ts` interface (so S4 sees `verifyToken(token, [primary, previous])`), the nonce-filter's `seen()` semantic.
- **Feed forward to S5:** `outline.md` S5, the `app.auth.voidEphemeral(session_id)` decorator (stub) — S5 turns the stub into a real implementation that pushes the session's nonce into the filter.
- **Can drop after S3:** HMAC byte-layout details (base64url-encoded `{payloadB64}.{macHex}`) — once the unit tests pass, the codec is opaque.
- **Carry forever:** the `RefusalReason` import discipline (no string literals); the constant-time bearer comparison pattern.

#### Risks
- **R-S3.1 — Non-constant-time bearer compare.** A naive `bearer === GATEWAY_BEARER` is a timing-attack surface. **Mitigation:** use `crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))` with a length-pre-check that itself doesn't leak (compare lengths inside `timingSafeEqual` by padding to a fixed buffer, then verifying length afterwards).
- **R-S3.2 — Bloom-filter FPR drift.** A poorly-sized filter (too few bits / too few hashes) can drift to FPR > 1%, causing nuisance 401s. **Mitigation:** the isolated test inserts 10k synthetic nonces and asserts FPR ≤ 1% over a separate 10k-nonce probe set; tuning is parameterised so an operator can bump `m` or `k` if real-world traffic shifts.
- **R-S3.3 — Audit-row `kind` enum drift.** If S3 imports the wrong `Kind` literal, the row silently fails zod parse and is dropped. **Mitigation:** S3 imports `Kind` from `schemas/audit-row.ts`; the `audit-row-written.test.ts` from S2 is extended to assert the exact `kind` value for each scenario.
- **R-S3.4 — Nonce filter rotation interacts with refresh path (S4).** S3 ships the filter; S4 reads it on refresh. If the rotation policy is wrong, S4's replay test will flake. **Mitigation:** filter rotation is **manual** (`pruneIfDue()` is called from the auth plugin's `onRequest` hook, not by a timer) — deterministic in tests via the injected `now()`.
- **Cross-slice file-touch hazard with S4:** S4 will extend `plugins/auth.ts` (add refresh path) and `routes/session.ts` (add refresh handler). Both files are owned by S3 at slice-close — S4 inherits them clean.
- **Cross-slice file-touch hazard with S5:** S5 will extend `plugins/auth.ts` to make `voidEphemeral` real. Coordinate: S3 commits the stub interface; S5 implements behind the same interface — no signature change.

---

### Slice S4 — `POST /v1/session/refresh` · dual-secret rotation · replay protection · runbook

#### Slice goal
Add the refresh half of the session handshake: verify an existing ephemeral token (dual-secret window), detect replays via the nonce filter, mint a fresh token under the **current** secret. Ship the operator runbook `docs/runbooks/secrets.md` that documents the rotation procedure.

#### User-visible behavior
After S4, a client can `POST /v1/session/refresh` with `Authorization: Bearer <GATEWAY_BEARER>` and `X-Ephemeral-Token: <token>`; if the token verifies under either the primary or previous HMAC secret AND the nonce is fresh, the server returns a new envelope with a fresh nonce and `session_id` preserved. A replayed token (nonce already in filter) returns `401 { refusal_reason: "auth_replay" }` and writes an audit row with `kind: "ephemeral_replay_rejected"`. The runbook documents the 90-day rotation cadence + 24-hour dual-secret window.

#### Spec ACs satisfied
- **US-1 AS-3** (`/v1/session/refresh` with fresh token → 200 + new envelope; new `nonce`, same `session_id`, new `server_time`, `ttl_seconds: 1800`).
- **US-1 AS-4** (replayed nonce → 401 `auth_replay` + audit row `kind: "ephemeral_replay_rejected"`).
- **US-6 AS-1** (nonce-in-filter-< 10-minutes → 401 `auth_replay`).
- **US-6 AS-3** (nonce older than 10 minutes — filter rotation reclaims; replay of ancient nonce intentionally not detected by filter; 30-min token TTL is outer envelope).
- **US-8 AS-1** (dual-secret verify succeeds against either secret; new mints only under current).
- **US-8 AS-2** (only current secret tried when `_PREVIOUS` unset).
- **US-8 AS-3** (runbook `docs/runbooks/secrets.md` prescribes the procedure + 90-day cadence).
- **FR-3** (`POST /v1/session/refresh` endpoint).
- **FR-12** (`docs/runbooks/secrets.md` at monorepo root).

#### Files added / modified
- **Modified** `apps/gateway/src/plugins/auth.ts` — add `onRequest` ephemeral-token verification path for `/v1/session/refresh` (and prepared for `/v1/turn` in 007). Reads `X-Ephemeral-Token` header → `verifyToken(token, [HMAC_SECRET, HMAC_SECRET_PREVIOUS].filter(Boolean))`. On verify-fail → 401 `auth_invalid`. On verify-success → check `app.nonces.seen(claim.nonce)`; if seen, write audit row `kind: "ephemeral_replay_rejected"` and reply 401 `auth_replay`; if not seen, attach `req.kidsafe = { claim, session_id: claim.session_id }` for the handler.
- **Modified** `apps/gateway/src/routes/session.ts` — add `POST /v1/session/refresh` handler. Reads `req.kidsafe.claim`, generates a fresh `nonce` and `server_time`, computes `bearer_hash = sha256Hex(GATEWAY_BEARER)`, mints a new token via `signToken(claim, HMAC_SECRET)` (always current secret, per CC-4). **Adds the OLD nonce to the filter** (`app.nonces.add(oldNonce)`) so a replay of the just-rotated token is rejected. Writes audit row `kind: "session_refreshed"`. Responds with `{ ephemeral_token, ttl_seconds, server_time, session_id: claim.session_id }`.
- **Added** `docs/runbooks/secrets.md` at monorepo root (`D:\Repos\imaginary-friend\docs\runbooks\secrets.md`). Sections: **HMAC rotation procedure** (set `_PREVIOUS = current` → set `HMAC_SECRET = new` → wait 24h → unset `_PREVIOUS`); **Recommended cadence** (90 days, immediately on suspected compromise); **OPS_BEARER rotation** (single-secret swap, brief downtime acceptable for diagnostics endpoint); **Audit-log retention procedure** (sibling section per OQ-AUDIT-ROTATION — describes `auto_vacuum=INCREMENTAL`, nightly `DELETE`, `incremental_vacuum`, and the `investigation_hold=1` exemption); **Bearer-extractability posture** (one-pager describing the supervised-demo posture and that `bearer_extractability_posture: supervised_demo_only` must remain in the boot log until App Attest / Play Integrity is adopted via OQ-08).
- **Added** `apps/gateway/tests/session-refresh.test.ts` — supertest: full mint→refresh→re-refresh happy path (each refresh yields a new token, same `session_id`); 401 `auth_invalid` with no/wrong bearer; 401 `auth_invalid` with malformed token; 401 `auth_replay` when re-using a token already refreshed.
- **Added** `apps/gateway/tests/session-refresh-dual-secret.test.ts` — supertest: mint a token under HMAC secret A, swap `HMAC_SECRET=B` and `HMAC_SECRET_PREVIOUS=A`, rebuild server, refresh the old token → 200 (verified against `_PREVIOUS`); new minted token only verifies under B going forward. After `HMAC_SECRET_PREVIOUS` is unset and the server is rebuilt, old-secret tokens → 401.
- **Added** `apps/gateway/tests/nonce-filter-window-rotation.test.ts` — supertest with fake time: mint a token, advance clock by 11 minutes, refresh the same token → assert that the **filter no longer rejects** the ancient nonce (US-6 AS-3 — protection intentionally bounded at 10 minutes; outer 30-minute TTL boundary still rejects via `claim.server_time` age check).
  - **Note:** the token's `server_time` age check is **implemented in this slice** as part of the refresh verifier — if `now - server_time > 30 * 60_000`, the token is rejected as expired (`auth_invalid`). This is the outer envelope US-6 AS-3 refers to. Reviewer note: this addition is implicit in spec FR-2 (`ttl_seconds: 1800`) but not separately enumerated as an AC; treating it as US-1 / US-6 compound coverage.

#### External deps to install
- **None.**

#### Checkpoint criteria
- [ ] All S1+S2+S3 tests still green.
- [ ] `session-refresh.test.ts`, `session-refresh-dual-secret.test.ts`, `nonce-filter-window-rotation.test.ts` green.
- [ ] Manual: full mint→refresh handshake via `curl` produces three distinct tokens (start, refresh-1, refresh-2) all with the same `session_id`.
- [ ] Manual: replaying a refresh-1 token after refresh-2 has been minted → 401 `auth_replay`.
- [ ] `docs/runbooks/secrets.md` exists at `D:\Repos\imaginary-friend\docs\runbooks\secrets.md`, is committed, and references the four operator-procedure sections.
- [ ] AP-12 dep-allowlist + no-transcript-bytes gates still green.
- [ ] Audit rows for refresh path: `kind: "session_refreshed"` on success, `kind: "ephemeral_replay_rejected"` on replay.

#### Context-management note
- **Can drop entirely after S4:** the dual-secret rollover byte-layout — once the test passes, it's a runbook-only concern.
- **Carry forever:** the `req.kidsafe` decorator shape (`{ claim, session_id }`) — sibling 007's `/v1/turn` handler consumes the same shape.
- **Do NOT need in S5's context:** S5 is parallel; it consumes only the public `app.auth.voidEphemeral(session_id)` decorator, not the refresh implementation.

#### Risks
- **R-S4.1 — Cross-slice file-touch with S5 on `plugins/auth.ts`.** S4 adds the refresh-path verification block (new `onRequest` handler for `/v1/session/refresh`); S5 implements `voidEphemeral` as a real function (replacing S3's stub). **Mitigation:** the two edits target **disjoint sections** of `auth.ts`: S4 adds a top-level handler registration; S5 implements an existing decorator. The interface (`app.auth.voidEphemeral(session_id: string): void`) was frozen in S3. **Merge protocol:** whichever slice lands first runs full tests on the touched file; the second slice rebases and runs again. If `crispy-implement` runs both in parallel via `autopilot_fleet`, the file-set conflict detector will serialise them — see Slice Dependency Graph notes below.
- **R-S4.2 — Server rebuild required between dual-secret test arrangements.** Boot-time config is loaded once. **Mitigation:** the test uses `buildServer({ overrides: { HMAC_SECRET, HMAC_SECRET_PREVIOUS } })` to inject test secrets without process-restart. The override seam is a one-line addition to `buildServer()`'s opts.
- **R-S4.3 — `server_time` age check belongs in S4 or S3?** Spec puts the 30-minute envelope at FR-2; S3 minted tokens but never verified server_time age. **Mitigation:** added explicitly here (S4) as part of the verifier — documented in the slice prose so the reviewer can challenge if the check should have shipped in S3.
- **R-S4.4 — Replay-protection asymmetry.** The S3 mint adds the new nonce to the filter so a replay of the *same just-minted token* against `start` is blocked. S4's refresh adds the OLD nonce on rotation. **Mitigation:** the asymmetry is intentional and documented inline in `routes/session.ts` — start cannot ever replay (there's no prior nonce to replay), so the filter-add is preemptive for the next refresh.
- **R-S4.5 — Runbook drift.** `docs/runbooks/secrets.md` describes a procedure that the operator may execute manually; if Fly's secret-set CLI changes, the runbook can drift. **Mitigation:** runbook references `flyctl secrets set / unset` with explicit example commands; review-on-rotation is a documented operator habit.

---

### Slice S5 — Rate-limit plugin · 429 contract · ephemeral voiding · `X-Session-Id` header wire

#### Slice goal
Register `@fastify/rate-limit` with three independent key generators (`bearer_hash`, `session_id` via `X-Session-Id` header per CC-2, `ip`) and **all six §7 budgets** (60/min + 200/hour + 1000/session cumulative for `session_id`; 500/day + 5000/30d for `bearer`; 30/min for `ip`). On 429, void the ephemeral via `app.auth.voidEphemeral(session_id)` and write an audit row with `kind: "rate_limit_breach"` + `key_class`. Honour Fly-secret env overrides per NFR-9.

#### User-visible behavior
After S5, a 61st request in 60 s from the same `session_id` → 429 with `{ refusal_reason: "rate_limit", retry_after_seconds: <int> }`, `Retry-After` header set, audit row `{ kind: "rate_limit_breach", key_class: "session_id" }`, and the current ephemeral token is voided (a subsequent `/v1/session/refresh` with that token returns 401 `auth_replay`). The same contract applies for `bearer_daily` (500/day), `bearer_30d` (5000/30d), and `ip` (30/min). The 1000-req-per-session cumulative cap is enforced via a cheap `COUNT(*) WHERE session_id=?` against the audit DB at request-start (cached for the request lifetime).

#### Spec ACs satisfied
- **US-2 AS-1** (60 req/min per `session_id` breach → 429 + `key_class: "session_id"` + ephemeral voided).
- **US-2 AS-2** (500 req/day per `bearer` → 429 + `key_class: "bearer_daily"`).
- **US-2 AS-3** (5,000 req/30d per `bearer` → 429 + `key_class: "bearer_30d"`).
- **US-2 AS-4** (30 req/min per `ip` → 429 + `key_class: "ip"`).
- **US-2 AS-5** (NFR-9 env-tunable: `RATE_LIMIT_BEARER_DAILY=100` override honoured on restart; same for `RATE_LIMIT_BEARER_30D`).
- **FR-4** (`@fastify/rate-limit` configuration with three independent counters; threshold-breach response shape; ephemeral voiding).
- **FR-5** (per-bearer rate cap = named compensating control for F-M-06).
- **FR-14** (`RefusalReason.rate_limit` from shared-types).
- **NFR-9** (Fly-secret env overrides for bearer daily / 30d budgets).
- **CC-2 deliverable** (`X-Session-Id` header key path; `/v1/session/start` exception — limiter falls back to bearer + ip on the start route).

#### Files added / modified
- **Added** `apps/gateway/src/plugins/rate-limit.ts` — registers `@fastify/rate-limit` with `global: false` (per-route registration so `/health` cheap is exempt). Defines three key generators:
  - `keyBearer = (req) => sha256Hex(req.headers.authorization?.replace('Bearer ', '') ?? '') ?? req.ip`
  - `keySession = (req) => req.headers['x-session-id'] ?? req.ip` (CC-2)
  - `keyIp = (req) => req.ip`
  Registers six independent `createRateLimit({ ... })` policies via the decorator (per `@fastify/rate-limit` v10 `createRateLimit` API, research §4.3) and composes them into a single `preHandler` for each rate-limited route — the first policy to breach wins; the audit row records the `key_class` of the breaching policy. Custom `errorResponseBuilder` emits `{ refusal_reason: RefusalReason.rate_limit, retry_after_seconds: ctx.ttlInSeconds }`. On breach, calls `app.auth.voidEphemeral(session_id)` and writes audit row `kind: "rate_limit_breach"` with `key_class` set.
- **Added** cumulative-1000-per-session enforcement: inside the same `preHandler`, executes `SELECT COUNT(*) FROM audit WHERE session_id = ? AND kind != 'session_start_unauthorized'` against the audit DB (cheap with the `ts_received, session_id` composite index — added here as a one-line DDL extension to `audit-log.ts`'s `CREATE INDEX IF NOT EXISTS`). If count ≥ 1000, breach with `key_class: "session_id"` and the same 429 contract.
- **Modified** `apps/gateway/src/plugins/audit-log.ts` — add `CREATE INDEX IF NOT EXISTS audit_session_id_idx ON audit(session_id, ts_received)` so the cumulative-counter query is O(log n). Tiny, additive — no row-shape change.
- **Modified** `apps/gateway/src/plugins/auth.ts` — implement `voidEphemeral(session_id: string)` for real (replacing S3's stub): looks up the most recent nonce minted for `session_id` via a small in-memory `Map<session_id, nonce>` maintained by mint+refresh, and `nonces.add(thatNonce)`. The map is bounded (FIFO LRU of ~10k entries; size matches the bloom filter).
- **Modified** `apps/gateway/src/routes/session.ts` — annotate `/v1/session/start` with `{ config: { rateLimit: { keyClass: ['bearer', 'ip'] } } }` (CC-2 exception: no `session_id` yet on start); annotate `/v1/session/refresh` with all three key classes.
- **Modified** `apps/gateway/src/server.ts` — register `plugins/rate-limit.ts` after `plugins/audit-log.ts` and before route mounting (intent §CC-1 plugin order).
- **Added** `apps/gateway/tests/rate-limit-session.test.ts` — supertest: mint a session, send 60 requests rapidly, assert 60 OKs, 61st → 429 with the documented body shape + `Retry-After` header; assert audit row `key_class: "session_id"`; subsequent refresh of the voided token → 401 `auth_replay`.
- **Added** `apps/gateway/tests/rate-limit-bearer-daily.test.ts` — supertest with env override `RATE_LIMIT_BEARER_DAILY=5`: mint 5 starts (each in a fresh session), 6th → 429 `key_class: "bearer_daily"`.
- **Added** `apps/gateway/tests/rate-limit-bearer-30d.test.ts` — supertest with env override `RATE_LIMIT_BEARER_30D=10` + fake time: behaviour over a 30-day window.
- **Added** `apps/gateway/tests/rate-limit-ip.test.ts` — supertest: send 30 requests from the same simulated IP, 31st → 429 `key_class: "ip"`.
- **Added** `apps/gateway/tests/rate-limit-session-1000-hard-cap.test.ts` — direct-insert 999 audit rows for `session_id = X` (or use `RATE_LIMIT_SESSION_TOTAL=10` test override), then send the cap+1th → 429 `key_class: "session_id"` (the cumulative-cap variant).
- **Added** `apps/gateway/tests/rate-limit-x-session-id-header.test.ts` — assert (a) `/v1/session/start` does NOT use `X-Session-Id` as a key (since there's no session yet); (b) `/v1/session/refresh` and (future) `/v1/turn` DO use the header; (c) a mismatched body↔header `session_id` on refresh → 401 `auth_invalid` (the truth-source assertion from CC-2).
- **Extended** `apps/gateway/tests/refusal-reason-source.test.ts` (from S3) — now scans `plugins/rate-limit.ts` too; fails on any string literal matching `RefusalReason.options`.

#### External deps to install
- **None.** `@fastify/rate-limit@^10.3.0` is already installed (research §1).

#### Checkpoint criteria
- [ ] All S1–S4 tests still green.
- [ ] All six new rate-limit tests green.
- [ ] AP-12 dep-allowlist + no-transcript-bytes gates still green.
- [ ] Manual: 61 rapid-fire requests under the same `session_id` produce 60 200s + 1 429; audit DB shows the 429 row with `kind: "rate_limit_breach"`, `key_class: "session_id"`.
- [ ] Manual: setting `RATE_LIMIT_BEARER_DAILY=5` in the env and restarting the server reduces the bearer-daily cap to 5 (NFR-9).
- [ ] `Retry-After` HTTP header is present on every 429 response with a non-zero integer value matching `retry_after_seconds` in the JSON body.

#### Context-management note
- **Can drop after S5:** the `@fastify/rate-limit` `createRateLimit` decorator-vs-hook mechanics; the cumulative-counter SQL — once tests pass, the plugin is opaque.
- **Carry forward to S6:** the `voidEphemeral` interface shape (S6's `/health/deep` does not call it but verifies the in-memory `Map<session_id, nonce>` size as part of `nonce_filter_size`'s adjacent diagnostic — or it stays separate; decision is S6's).
- **Do NOT need in S6's context:** the six budget numbers — those are now config-driven from S1's `schemas/config.ts`.

#### Risks
- **R-S5.1 — Cumulative-counter SQL latency.** A `SELECT COUNT(*) WHERE session_id = ?` runs on every rate-limited request; without the index it's a table scan. **Mitigation:** the index addition to `audit-log.ts` is part of S5's deliverable; the test asserts that a 10k-row table can answer the count query in < 5 ms.
- **R-S5.2 — `voidEphemeral` race.** A 429 voids the ephemeral by adding its nonce to the filter; if the client's already-in-flight refresh races in, the refresh may or may not see the void depending on ordering. **Mitigation:** the void happens **synchronously** inside the same `preHandler` that fires the 429, BEFORE the response is sent; any subsequent refresh on a different connection sees the void. Documented invariant + a test exercises the race via a deliberately interleaved supertest.
- **R-S5.3 — `X-Session-Id` header forging.** A malicious client could forge the header to land in someone else's counter. **Mitigation:** documented in CC-2 — the bearer-class counter is the real ceiling; header is a fast-path key, not a security boundary. Cross-feature wire-contract item for sibling 007 (CC-2 SR-005); flagged in this slice's risk callout.
- **R-S5.4 — Cross-slice file-touch with S4 on `plugins/auth.ts`.** As above (R-S4.1); same mitigation. The `voidEphemeral` body lands here; the `voidEphemeral` *interface* shipped in S3. **If S4 and S5 run in parallel via `autopilot_fleet`, `crispy-implement`'s file-set conflict detector should serialise them on `plugins/auth.ts`** — the static `parallelizable_with` hint below acknowledges this and explicitly documents the conflict.
- **R-S5.5 — `RATE_LIMIT_BEARER_DAILY` / `_30D` override scope.** The override is per-environment; an operator forgetting to set it in `demo` while it's set in `staging` could surprise. **Mitigation:** boot log line records the active budgets (skeleton in S1; full form in S6) so any drift is visible in flight.

---

### Slice S6 — `/health/deep` · SSE plugin smoke · bearer-extractability posture marker · final acceptance

#### Slice goal
Replace S1's 501 stub on `/health/deep` with a real handler (ops-bearer gated, SQLite write-probe, nonce-filter size, latency histogram snapshot, `audit_write_failures_total`, `build_id`). Register `fastify-sse-v2` with a smoke test confirming an SSE-shaped route can be defined. Emit the full §CC-8 boot posture marker. Run a final supertest pass against the complete spec Success Criteria checklist.

#### User-visible behavior
After S6, a `curl -H "Authorization: Bearer $OPS_BEARER" localhost:3000/health/deep` returns `{ status: "ok", uptime_s, sqlite_writable: true, nonce_filter_size, audit_write_failures_total, build_id, latency_p50_ms: {...}, latency_p95_ms: {...} }`. Without the ops bearer (or with the child-app bearer), the same call returns `401 { refusal_reason: "auth_invalid" }`. On boot, the server emits a single `info` line containing `build_id`, `node_version`, `fastify_version`, `model_ids`, `bearer_extractability_posture: "supervised_demo_only"`, and `<set>`/`<unset>` markers for all five secrets. If `NODE_ENV=production` and `FLY_APP_NAME` doesn't match `^if-gateway-(staging|demo)$`, a `warn` line is emitted alongside (NFR-4).

#### Spec ACs satisfied
- **US-5 AS-2** (`/health/deep` with `OPS_BEARER` → 200 + documented diagnostics shape; `sqlite_writable` is a real probe).
- **US-5 AS-3** (`/health/deep` without ops bearer → 401 `auth_invalid`).
- **US-7 AS-2** (full boot log field set per CC-8; `<set>` markers, never values; **closes SR-006**).
- **NFR-3** (secrets never in logs / errors / `/health/deep`; final verification).
- **NFR-4** (production-mode warn line when `FLY_APP_NAME` doesn't match `^if-gateway-(staging|demo)$`).
- **R-6 mitigation** (`fastify-sse-v2 ^4` smoke test: server boots, an SSE-shaped route can be defined without error).
- **Final acceptance** against all 13 Success Criteria checkboxes (the supertest "smoke" suite runs the curl-equivalent of each).

#### Files added / modified
- **Added** `apps/gateway/src/plugins/sse.ts` — Fastify plugin: `app.register(FastifySSEPlugin, { retryDelay: false })` (the unscoped name; F-2 closure). No route consumers yet — those land in 004 / 007.
- **Modified** `apps/gateway/src/routes/health.ts` — replace the S1 `/health/deep` 501 stub with the real handler. Reads `Authorization: Bearer <OPS_BEARER>` (constant-time compare against `OPS_BEARER` env, distinct from `GATEWAY_BEARER`). On unauthorized → 401 `auth_invalid` + audit row. On authorized:
  - SQLite write-probe: `BEGIN IMMEDIATE; ROLLBACK;` against the audit DB → `sqlite_writable: true/false`.
  - `nonce_filter_size`: from `app.nonces.size()`.
  - `audit_write_failures_total`: from `app.auditLog.failureCounter()`.
  - `uptime_s`: `process.uptime()`.
  - `build_id`: from `process.env.BUILD_ID` (set by tsup at build time; fallback `"dev"`).
  - `latency_p50_ms` / `latency_p95_ms`: from `app.latencyHistogram.snapshot()`.
- **Modified** `apps/gateway/src/index.ts` — replace the S1 skeleton boot log with the **full CC-8 form**: emit a single `info` line containing all 11 named fields (`build_id`, `node_version`, `fastify_version`, `model_ids: ["gpt-5", "gpt-5-mini"]`, `bearer_extractability_posture: "supervised_demo_only"`, `gateway_bearer: "<set>"`, `gateway_token_hmac_secret: "<set>"`, `gateway_token_hmac_secret_prev: "<set>"|"<unset>"`, `openai_api_key: "<set>"`, `ops_bearer: "<set>"`, plus the dev-mode `loaded .env (dev only)` line from S1). Emit the NFR-4 `warn` line if `NODE_ENV === "production"` AND `FLY_APP_NAME !== "if-gateway-staging"` AND `FLY_APP_NAME !== "if-gateway-demo"`.
- **Modified** `apps/gateway/src/server.ts` — register `plugins/sse.ts` after `plugins/audit-log.ts` and before route mounting (between audit-log and auth per intent §CC-1 plugin order). The route registration of `/v1/session/start|refresh` was already complete in S3/S4.
- **Added** `apps/gateway/tests/health-deep.test.ts` — supertest: 401 without ops bearer; 401 with wrong ops bearer; 401 with `GATEWAY_BEARER` (principle-of-least-privilege check); 200 with `OPS_BEARER` + full body shape assertion; `sqlite_writable: true` after a successful probe; `audit_write_failures_total` increments after a forced write failure (re-runs S2's harness); rate-limited under the ops budget (60/min).
- **Added** `apps/gateway/tests/sse-smoke.test.ts` — register an SSE-shaped route via `app.get('/sse-test', (req, reply) => reply.sse({ data: 'hello' }))`, supertest: server boots, the route returns `Content-Type: text/event-stream`, the body contains `data: hello`. **The route is test-only — it does NOT ship in the production bundle**, achieved via a `if (process.env.NODE_ENV === 'test')`-gated registration in `server.ts` OR by registering it only inside the test harness via the `buildServer({ extraRoutes })` opts. Decision: **opts-based extra-route injection** (cleaner separation; no `NODE_ENV` branch in shipping code).
- **Added** `apps/gateway/tests/boot-redaction-full.test.ts` — replaces S1's skeleton `boot-redaction.test.ts`. Asserts the full CC-8 field set; asserts NO secret value appears anywhere in the log line text; asserts the NFR-4 warn line fires when `FLY_APP_NAME` is a non-matching production name.
- **Added** `apps/gateway/tests/success-criteria-acceptance.test.ts` — the final integration pass. One test per Success Criteria checkbox from `spec.md`:
  - `/health` p95 ≤ 5 ms (10-iteration micro-benchmark).
  - `/health/deep` 401 without `OPS_BEARER`; 200 with.
  - `POST /v1/session/start` 401 with no/wrong bearer; 200 with valid bearer + token verifies.
  - `POST /v1/session/refresh` rejects replayed nonce with 401 `auth_replay`.
  - Rate-limit 429 contract on `session_id`.
  - Audit-log row written for every test request.
  - Dual-secret window: token A verifies after `_PREVIOUS=A` set and current rotated to B.
  - `pnpm --filter imaginary-friend-gateway dep-allowlist` passes (re-run the existing test).
  - `docs/runbooks/secrets.md` exists at the monorepo root.
  - Boot log includes the full CC-8 field set.
  - No transcript-related fields in any log-format string under `apps/gateway/src/**` (re-run S1's test).
  - `pnpm --filter imaginary-friend-gateway typecheck` passes.
- **Modified** `apps/gateway/tests/refusal-reason-source.test.ts` (from S3, extended in S5) — final extension to also scan `routes/health.ts` (which now responds with `RefusalReason.auth_invalid` on the deep-health 401 path).

#### External deps to install
- **None.** `fastify-sse-v2@^4.2.2` is already installed (research §1, F-2 closure).

#### Checkpoint criteria
- [ ] All S1–S5 tests still green.
- [ ] All S6 new tests green (`health-deep`, `sse-smoke`, `boot-redaction-full`, `success-criteria-acceptance`).
- [ ] Every Success-Criteria checkbox from `spec.md` is mapped to an assertion in `success-criteria-acceptance.test.ts`.
- [ ] Manual: `curl -H "Authorization: Bearer $OPS_BEARER" localhost:3000/health/deep` returns the full diagnostics shape; without the header returns 401.
- [ ] Boot log shows the full 11-field CC-8 form; no secret values appear.
- [ ] AP-12 dep-allowlist + no-transcript-bytes-in-logs gates still green on the final tree.
- [ ] `pnpm --filter imaginary-friend-gateway test` exit code is 0; `pnpm --filter imaginary-friend-gateway build` produces a clean tsup bundle.
- [ ] `pnpm-lock.yaml` final diff is clean (no untracked dep additions beyond S1's three).

#### Context-management note
- **Reset advised before S6:** all prior slices' implementation details can drop; S6 needs only `intent.md §CC-8` (boot marker), `architecture.md §7 F-M-06`, `spec.md US-5 + Success Criteria`, and the already-shipped plugin / route interfaces.
- **Carry forward to 004 / 007 / sibling features:** the `app.auditLog.write(row)`, `req.kidsafe.claim`, and `app.auth.voidEphemeral(session_id)` interfaces. These are this feature's public surface for downstream features.

#### Risks
- **R-S6.1 — `fastify-sse-v2 ^4` registration shape under Fastify 5.** Research §4.2 verified the plugin is wrapped via `fastify-plugin@^4.3.0` with `fastify: ">=3"`. **Mitigation:** the smoke test asserts boot success + an `Content-Type: text/event-stream` response from a test-only SSE route. If the plugin drifts in a future bump, the smoke test fails loudly.
- **R-S6.2 — `BUILD_ID` env var not set at dev time.** **Mitigation:** the handler falls back to `"dev"` when `process.env.BUILD_ID` is absent; the test asserts both code paths.
- **R-S6.3 — Constant-time `OPS_BEARER` compare drift.** Same risk as R-S3.1. **Mitigation:** reuse the constant-time-compare helper from S3 (`crypto.timingSafeEqual`).
- **R-S6.4 — `SELECT COUNT(*) WHERE session_id` from S5 vs `BEGIN IMMEDIATE; ROLLBACK` from S6 contention.** A write-probe holding a write lock could block a concurrent cumulative-counter read. **Mitigation:** WAL mode (set in S2) allows concurrent readers + a single writer; the write-probe is `BEGIN IMMEDIATE` (acquires the write lock briefly) → `ROLLBACK` (releases). Documented in `routes/health.ts` inline comment.
- **R-S6.5 — Final acceptance test is brittle if any prior slice's interface drifts.** **Mitigation:** `success-criteria-acceptance.test.ts` is intentionally integration-tier (no mocking) and asserts only the spec-promised behaviour, not implementation details — so refactors don't break it.

---

## Slice Dependency Graph (Visual)

```
                      ┌────────────────────────────┐
                      │ S1 — scaffold + obs +      │
                      │  /health + CI gates        │
                      └────────────────────────────┘
                              │
                              ▼
                      ┌────────────────────────────┐
                      │ S2 — audit-log plugin +    │
                      │  retention                 │
                      └────────────────────────────┘
                              │
                              ▼
                      ┌────────────────────────────┐
                      │ S3 — bearer auth + HMAC +  │
                      │  nonce filter + start mint │
                      └────────────────────────────┘
                          │           │
                ┌─────────┘           └──────────────┐
                ▼                                    ▼
   ┌────────────────────────┐          ┌────────────────────────────┐
   │ S4 — refresh + dual-   │  ←─||─→  │ S5 — rate-limit + 429 +    │
   │  secret + replay       │ parallel │  voidEphemeral + headers   │
   └────────────────────────┘          └────────────────────────────┘
                ▲                                    ▲
                └──────────────┐         ┌──────────┘
                               ▼         ▼
                      ┌────────────────────────────┐
                      │ S6 — /health/deep + SSE    │
                      │  smoke + posture + accept  │
                      └────────────────────────────┘
```

**Parallelizable pair: S4 ↔ S5.** Both extend `apps/gateway/src/plugins/auth.ts` (S4 adds the refresh-path `onRequest` handler; S5 implements the `voidEphemeral` body that S3 stubbed). The edits target disjoint sections of the file; the interface (`app.auth.voidEphemeral(session_id: string): void`) was frozen in S3. `crispy-implement`'s file-set conflict detector should **serialise the two slices on `plugins/auth.ts` only if its conflict-detection granularity is file-level**. If it's line-range-aware, true parallelism is safe.

## Slice Dependency Graph {#slice-dependency-graph}

```yaml
slices:
  - id: S1
    name: scaffold-prereqs-bootstrap-observability-health-cheap-ci-gates
    depends_on: []
    parallelizable_with: []
    automation: HITL
    automation_reason: "Touches monorepo-root package.json, ships two policy CI gates (AP-12 + no-transcript-bytes), establishes UUID-v7 audit-id invariant — every later slice depends on these boundaries holding."
    checkpoint_criteria_count: 8
    estimated_complexity: medium
  - id: S2
    name: audit-log-plugin-and-retention
    depends_on: [S1]
    parallelizable_with: []
    automation: HITL
    automation_reason: "Realises architecture §6.2 retention contract + best-effort onResponse semantics; PII/transcript boundary is enforced here; nightly DELETE is operator-observable."
    checkpoint_criteria_count: 6
    estimated_complexity: medium
  - id: S3
    name: bearer-auth-hmac-nonce-session-start
    depends_on: [S1, S2]
    parallelizable_with: []
    automation: HITL
    automation_reason: "Security-critical: HMAC composition, constant-time bearer compare, nonce bloom filter, unauthorized-path audit row required by P1 acceptance scenarios."
    checkpoint_criteria_count: 6
    estimated_complexity: high
  - id: S4
    name: session-refresh-dual-secret-replay
    depends_on: [S3]
    parallelizable_with: [S5]
    automation: HITL
    automation_reason: "Dual-secret rotation + replay-rejection are spec-defined security gates; SR-001 kind: ephemeral_replay_rejected audit row asserted by P1 ACs; docs/runbooks/secrets.md is operator-facing."
    checkpoint_criteria_count: 7
    estimated_complexity: medium
  - id: S5
    name: rate-limit-plugin-429-contract-x-session-id
    depends_on: [S2, S3]
    parallelizable_with: [S4]
    automation: HITL
    automation_reason: "F-M-06 named compensating control; six §7 budgets including cumulative-via-audit 1000/session cap; voids ephemeral on 429; CC-2 X-Session-Id wire-contract item flagged for sibling 007."
    checkpoint_criteria_count: 6
    estimated_complexity: high
  - id: S6
    name: health-deep-sse-smoke-posture-marker
    depends_on: [S1, S2, S3, S5]
    parallelizable_with: []
    automation: HITL
    automation_reason: "Bearer-extractability posture marker (CC-8) is the in-flight auditable F-M-06 mitigation; ops-bearer separation is principle-of-least-privilege; final supertest pass against the full spec Success Criteria."
    checkpoint_criteria_count: 8
    estimated_complexity: medium
```

> **Note (per the create-outline skill):** `parallelizable_with` is a static planning-time hint, not a runtime guarantee. `crispy-implement` re-evaluates parallelizability dynamically based on dependency satisfaction and file-set conflict detection at execution time. The S4↔S5 pair shares `apps/gateway/src/plugins/auth.ts`; if the conflict detector is file-level only, the pair will serialise — that's acceptable, the static hint stays `true` to surface the opportunity.

**Note on S6's depends_on omitting S4:** S6 does not directly verify the refresh path beyond what the `success-criteria-acceptance.test.ts` re-runs from S4's test surface. S4 must be **merged** before S6's acceptance test can run end-to-end (mint → refresh → dual-secret → replay), so an implicit ordering exists, but the graph edge is omitted because S6 modifies no file that S4 owns. **If the implementer prefers an explicit edge, add `S4` to S6's `depends_on`.** The current shape allows S4 and S6 to share a worktree if S5 lands first, which is the cheapest serialisation.

---

## Context Management Summary

- **Maximum files open per slice:** ~12 (avg). S3 and S5 are the busiest (~16 each); S1 and S6 are the most touch-intensive but on short files.
- **Recommended context resets:**
  - After S1: drop CI-gate parser internals; keep `buildServer()` order.
  - After S2: drop pragma/retention internals; keep `app.auditLog.write` shape and the `Kind` enum.
  - After S3: drop HMAC byte layout; keep `RefusalReason` discipline + `req.kidsafe.claim` shape.
  - After S4: drop dual-secret byte layout; keep `verifyToken(token, secrets[])` signature.
  - After S5: drop budget numerology; keep `voidEphemeral` semantic.
- **State that carries across slices:**
  - The `buildServer()` plugin-registration order (`observability → request-id → audit-log → sse → rate-limit → auth → routes`).
  - The `app.auditLog.write`, `app.auth.bearerOk`, `app.auth.voidEphemeral`, `app.nonces`, `app.latencyHistogram` decorator surface.
  - The `Kind` audit-row enum (extended by every audit-emitting slice).
  - The CI gates added in S1 (every later slice runs under them).

## Verification Strategy (Cross-Slice)

After S6, the complete feature is verified by:

1. **`pnpm --filter imaginary-friend-gateway test`** — full vitest+supertest pass including the `success-criteria-acceptance.test.ts` integration suite.
2. **`pnpm --filter imaginary-friend-gateway build`** — tsup bundle produced.
3. **`pnpm --filter imaginary-friend-gateway typecheck`** — strict-mode pass against `imaginary-friend-shared-types`.
4. **Manual smoke run:** `pnpm --filter imaginary-friend-gateway dev`, then a curl sequence against each spec Success Criteria checkbox (the integration test already covers these, but a manual pass confirms boot log shape + handshake flow).
5. **CI dry-run:** the dep-allowlist gate and the no-transcript-bytes-in-logs gate run as part of the test suite; CI should be green on the final commit.
6. **Negative spot-check:** temporarily add a banned analytics SDK and confirm CI fails; revert before merge.

The feature is considered done when every checkbox under `spec.md §Success Criteria` is mapped to a test assertion and that assertion is green.

---

## Risk Notes (Outline-Level)

- **Highest aggregate risk: S3 + S5.** Both are security-boundary slices with hand-rolled crypto/replay/rate-limit code. Both flagged `estimated_complexity: high`. Both should receive reviewer attention proportional to their risk profile.
- **Cross-slice file-touch:** the **only** real overlap is `apps/gateway/src/plugins/auth.ts` between S4 and S5. Documented in both slice risk callouts. The S3-frozen `voidEphemeral` interface is the contract.
- **Cross-feature wire-contract:** CC-2's `X-Session-Id` header mirror in the mobile request builder is a sibling-007 Clarify-gate handoff. This feature ships its half; 007's Clarify must consume the contract. Flagged for the project orchestrator (`project-manifest.yaml` cross-feature notes).
- **Cross-feature schema:** audit-row / session-envelope / latency-marker schemas remain gateway-local (CC-5). If 004 / 007 need to consume them, a future PR promotes them to `imaginary-friend-shared-types`; this feature explicitly does not.
- **No new architectural decisions in S6.** S6 is a packaging / acceptance slice. If a real decision surfaces during S6, that's a signal that an earlier slice closed prematurely.
