# Feature Specification: Gateway Foundation & Auth

| Field        | Value                                                                                  |
|--------------|----------------------------------------------------------------------------------------|
| **Feature**  | 003 · gateway-foundation-and-auth                                                      |
| **Folder**   | `crispy-docs/projects/003-imaginary-friend/features/003-gateway-foundation-and-auth/`  |
| **Theme**    | TH-06 (Kid-safe LLM envelope) — transport + auth + audit + observability infrastructure |
| **Priority** | P1                                                                                     |
| **Depends on** | 001-shared-types-schemas-and-providers                                               |
| **Auto-split sibling of** | 004-gateway-kid-safe-sandwich                                              |
| **Status**   | Draft                                                                                  |

---

## Overview

This feature stands up the Fastify gateway server skeleton that every later kid-safe interaction will ride on. Concretely, it owns the **transport layer + session-auth handshake + ephemeral-token issuance + rate-limit enforcement + audit-log writer + observability foundation** — the physical embodiment of `vision.md` TH-06 "kid-safe LLM envelope" minus the content/policy sandwich, which is `004-gateway-kid-safe-sandwich`.

The gateway is the only repo allowed to hold the OpenAI API key (`architecture.md §5` *Responsibilities by boundary*). Its existence is justified by `domain-research.md §4 Reference A` (kid-safe gateway pattern). Without this feature shipping first, no downstream feature (004 moderation sandwich, 005 memory envelope receipt, 007 SSE streaming proxy, 008 voice-loop client wiring) can integrate against a real endpoint.

The gateway scaffold already exists at `apps/gateway` (per `scaffold-report.md`). `fastify-sse-v2 ^4` (the unscoped name; F-2 closed) is installed. `@fastify/rate-limit ^10`, `fastify ^5`, `pino ^10`, `zod ^4`, and `better-sqlite3 ^12` are installed. Node 22 LTS is the runtime. `tsup` is the bundler; `vitest + supertest` is the test stack.

This feature wires those parts into a coherent server with a working `POST /v1/session/start` → `POST /v1/session/refresh` handshake, an `@fastify/rate-limit` plugin configured with the §7 budgets, an `fastify-sse-v2` registration (no route consumers yet — those land in 004 and 007), a `better-sqlite3` audit-log writer, and `pino` request-id-correlated structured logging.

---

## User Stories

### [US-1] Bearer-bound session handshake mints an ephemeral token — Priority: P1

**As** the mobile client, **I want** to exchange my build-time bearer for a per-session ephemeral token bound to my `session_id`, **so that** every subsequent request can be replay-protected and revocable without the gateway needing to store session state.

#### Acceptance Scenarios

- **Given** a request with a valid `Authorization: Bearer <GATEWAY_BEARER>` header, **When** the client `POST`s `/v1/session/start` with body `{ "client_caps": { "cue_protocol_version": "1" } }`, **Then** the response is HTTP 200 with JSON `{ ephemeral_token, ttl_seconds: 1800, server_time, session_id }`, the `ephemeral_token` is an HMAC-SHA-256 over `{bearer_hash, session_id, server_time, nonce}` keyed with `GATEWAY_TOKEN_HMAC_SECRET`, and `session_id` is a UUID v7.
- **Given** a request **without** a `Bearer` header (or with a wrong bearer), **When** the client `POST`s `/v1/session/start`, **Then** the response is HTTP 401 with body `{ "refusal_reason": "auth_invalid" }` and the §6.2 audit-log row records `kind: "session_start_unauthorized"` with no transcript payload.
- **Given** a valid ephemeral token less than 5 minutes from expiry, **When** the client `POST`s `/v1/session/refresh` with `Authorization: Bearer <GATEWAY_BEARER>` and `X-Ephemeral-Token: <token>`, **Then** the response is HTTP 200 with a freshly minted token (new `nonce`, same `session_id`, new `server_time`, `ttl_seconds: 1800`).
- **Given** an ephemeral token whose `nonce` was previously seen (replay), **When** the client `POST`s `/v1/session/refresh` with that token, **Then** the response is HTTP 401 with body `{ "refusal_reason": "auth_replay" }` and the §6.2 audit-log row records `kind: "ephemeral_replay_rejected"`.

### [US-2] Per-key rate limits stop relay abuse before the OpenAI bill grows — Priority: P1

**As** the gateway operator, **I want** independent rate-limit counters per `bearer`, per `session_id`, and per `ip`, **so that** a leaked bearer or runaway client cannot exfiltrate budget through repeat calls to the gateway.

#### Acceptance Scenarios

- **Given** a `session_id` that has already made 60 requests in the current rolling 60-second window, **When** the client sends a 61st request to any rate-limited route, **Then** the response is HTTP 429 with body `{ "refusal_reason": "rate_limit", "retry_after_seconds": <int> }`, the `Retry-After` header is set, the §6.2 audit-log row records `kind: "rate_limit_breach"` with the key class (`session_id`), and the **current ephemeral token is voided** (the client must re-mint via `/v1/session/start`).
- **Given** a `bearer` that has already made 500 requests in the current rolling 24-hour window, **When** any session under that bearer sends an additional request, **Then** the response is HTTP 429 with `refusal_reason: "rate_limit"` and the key class in the audit row is `bearer_daily`.
- **Given** a `bearer` that has made 5,000 requests in the current rolling 30-day window, **When** any session under that bearer sends an additional request, **Then** the response is HTTP 429 with `refusal_reason: "rate_limit"` and the key class is `bearer_30d`.
- **Given** an `ip` that has made 30 requests in the current rolling 60-second window, **When** that IP sends an additional request, **Then** the response is HTTP 429 with `refusal_reason: "rate_limit"` and the key class is `ip`.
- **Given** the Fly secret `RATE_LIMIT_BEARER_DAILY` is overridden to `100`, **When** the server is restarted, **Then** the daily bearer cap honors the override (and the 30-day override via `RATE_LIMIT_BEARER_30D` is similarly applied).

### [US-3] Audit log captures every gateway turn without retaining transcripts — Priority: P1

**As** the gateway operator investigating a regression or moderation slip, **I want** an append-only audit log of every request/verdict/latency triple, **so that** I can correlate a mobile `request_id` with the server-side decision trail without ever persisting child speech.

#### Acceptance Scenarios

- **Given** any request that reaches the gateway, **When** the request completes (success, 4xx, or 5xx), **Then** a row is written to the `better-sqlite3` audit log with the §6.2 required fields (`request_id`, `session_id`, `ts_received`, `model_id?`, `input_moderation?`, `output_moderation?`, `refusal_reason?`, `latency_ms` breakdown, `error?`) and **no transcript text** unless `DEBUG_AUDIT_TRANSCRIPTS=1` AND the developer-device fingerprint check passes.
- **Given** the audit-log retention policy of ≤ 30 days, **When** a nightly retention job runs, **Then** rows older than 30 days are deleted via a single `DELETE FROM audit WHERE ts_received < now() - INTERVAL 30 DAY` (SQLite-flavoured equivalent), the operation is atomic, the deletion count is logged to `pino`, and a Justified-Retention-Extension flag (per `architecture.md §6.2`) suppresses deletion for rows tagged `investigation_hold=1`.
- **Given** a write failure to the audit-log SQLite file (disk full, file locked), **When** the gateway attempts to write, **Then** the failure is logged via `pino` at `error` level, the original request still succeeds (audit log is best-effort, not blocking), and an internal counter `audit_write_failures_total` increments for `/health/deep` surfacing.

### [US-4] Pino structured logging carries request-id correlation and latency histograms — Priority: P1

**As** a developer debugging a slow turn, **I want** every gateway log line to include the `request_id` and the latency breakdown (`stt`, `llm_ttft`, `tts_first_audio`, `end_to_end`), **so that** I can correlate a single child turn from mobile log → gateway log → audit row.

#### Acceptance Scenarios

- **Given** any incoming HTTP request, **When** Fastify processes it, **Then** every `pino` log line emitted within that request's scope includes a `request_id` field (UUID v7, generated at request start), `session_id` (when known after auth), and `route`.
- **Given** a completed request, **When** the response is sent, **Then** a single `request.completed` log line records the four latency markers (`stt_ms`, `llm_ttft_ms`, `tts_first_audio_ms`, `end_to_end_ms`) — markers absent from this feature's routes (e.g., `stt_ms` on `/v1/session/start`) are emitted as `null`, not omitted, to keep the schema stable.
- **Given** the production-PoC build, **When** any log line is written, **Then** **no transcript bytes, audio bytes, or camera-frame bytes** appear in the line; a CI grep gate fails the build if `audio_b64`, `transcript`, or `frame_b64` appears in a log-format string under `apps/gateway/src/**`.

### [US-5] Two-tier health endpoint: cheap `/health` for Fly + auth-gated `/health/deep` for diagnostics — Priority: P1

**As** the Fly platform and as a gateway operator, **I want** a cheap `/health` for orchestrator probes and a separate, auth-gated `/health/deep` for diagnostics, **so that** the Fly health-check never hits SQLite and the deep probe never leaks server internals to anonymous callers.

#### Acceptance Scenarios

- **Given** any caller (no auth required), **When** they `GET /health`, **Then** the response is HTTP 200 with body `{ "status": "ok" }` in ≤ 5 ms p95, **no database is touched**, and the route is exempted from rate limiting (so a misconfigured probe cannot trip a 429).
- **Given** a caller with `Authorization: Bearer <OPS_BEARER>` (a separate ops-only secret distinct from `GATEWAY_BEARER`), **When** they `GET /health/deep`, **Then** the response is HTTP 200 with JSON `{ status, uptime_s, sqlite_writable: bool, nonce_filter_size, audit_write_failures_total, build_id }`, the `sqlite_writable` flag reflects a real probe write+rollback against the audit-log file, and the route IS subject to rate limiting (with a generous ops budget).
- **Given** a caller **without** the ops bearer (or with the child-app bearer), **When** they `GET /health/deep`, **Then** the response is HTTP 401 with body `{ "refusal_reason": "auth_invalid" }`.

### [US-6] Replay protection via in-memory nonce bloom filter (≤ 10-minute window) — Priority: P2

**As** the gateway, **I want** to reject replayed ephemeral tokens within a 10-minute window, **so that** a sniffed token cannot be reused beyond the live network exchange that captured it.

#### Acceptance Scenarios

- **Given** an ephemeral token whose `nonce` was added to the bloom filter < 10 minutes ago, **When** the token is presented on `/v1/session/refresh`, **Then** the request is rejected with HTTP 401 `{ "refusal_reason": "auth_replay" }`.
- **Given** the bloom filter is sized for ~10,000 nonces with a false-positive rate ≤ 1 %, **When** a never-seen nonce coincidentally hashes to a set bit (false positive), **Then** the client is rejected and **must** re-mint via `/v1/session/start` (the false positive is documented as acceptable cost — `architecture.md §7` *Per-session ephemeral token*).
- **Given** a nonce older than 10 minutes, **When** the filter's rolling window rotates, **Then** that nonce slot is reclaimed and a replay of that ancient nonce will not be detected by the filter — protection is intentionally bounded at 10 minutes; the 30-minute token TTL is the outer envelope.

### [US-7] Configuration & secrets surface — Priority: P1

**As** the operator, **I want** all secrets read from environment / Fly secrets at startup with a fail-fast schema check, **so that** misconfigured deploys are caught at boot, not at the first child request.

#### Acceptance Scenarios

- **Given** missing `OPENAI_API_KEY`, `GATEWAY_BEARER`, `GATEWAY_TOKEN_HMAC_SECRET`, or `OPS_BEARER` at boot, **When** the gateway starts, **Then** it logs an `error` line naming the missing variable(s) and exits with a non-zero code (no partial-start state).
- **Given** all required env vars are present, **When** the gateway starts, **Then** the boot log line records `build_id`, `node_version`, `fastify_version`, and `model_ids` but **never** the values of secrets (only their presence as `<set>`).
- **Given** a developer running locally with `.env`, **When** the gateway starts, **Then** the `.env` file is loaded only if `NODE_ENV !== "production"`, the `.env` path is gitignored (`scaffold-report.md` confirms), and the boot log emits a one-line warning `loaded .env (dev only)`.

### [US-8] HMAC secret rotation runbook + dual-secret graceful-rollover window — Priority: P2

**As** the operator rotating `GATEWAY_TOKEN_HMAC_SECRET`, **I want** a 24-hour dual-secret rollover window, **so that** tokens minted under the old secret remain valid while new tokens are minted under the new secret.

#### Acceptance Scenarios

- **Given** Fly secrets `GATEWAY_TOKEN_HMAC_SECRET` (new) and `GATEWAY_TOKEN_HMAC_SECRET_PREVIOUS` (old) both set, **When** verifying an ephemeral token, **Then** verification succeeds if the HMAC matches **either** secret; new mints only use the current secret.
- **Given** `GATEWAY_TOKEN_HMAC_SECRET_PREVIOUS` is unset, **When** verifying, **Then** only the current secret is tried — this is the steady-state shape after rotation completes.
- **Given** the operator follows `docs/runbooks/secrets.md` (a new file shipped with this feature), **When** they run a rotation, **Then** the runbook prescribes: set `_PREVIOUS` = current → set `GATEWAY_TOKEN_HMAC_SECRET` = new → wait 24 h (≥ 30-min TTL × 4 safety factor) → unset `_PREVIOUS`. Recommended cadence: **every 90 days** (or immediately on suspected compromise).

### [US-9] Dependency-allowlist CI check excludes third-party analytics SDKs — Priority: P2

**As** a kid-safe-policy enforcer, **I want** the gateway build to fail if any third-party analytics SDK appears in the dependency graph, **so that** AP-12 (analytics SDK leakage) cannot regress silently.

#### Acceptance Scenarios

- **Given** the `apps/gateway` workspace, **When** CI runs the dep-allowlist check, **Then** the check fails if any of `mixpanel`, `amplitude`, `@amplitude/*`, `@segment/*`, `firebase-analytics`, `posthog-node`, `heap-api`, or a sentry package configured in analytics-mode appears in `pnpm-lock.yaml` for the gateway's resolution.
- **Given** a developer adds an allowlisted operational dep (e.g., a new Fastify plugin), **When** they run `pnpm install`, **Then** the dep-allowlist check passes and the build proceeds.

### [US-10] Latency histogram emission for downstream observability — Priority: P3

**As** the future 007 streaming-proxy feature, **I want** the `pino` histogram primitive already in place, **so that** wiring the four latency markers in is a single function call, not a foundational change.

#### Acceptance Scenarios

- **Given** the gateway exposes a `recordLatency(marker: "stt"|"llm_ttft"|"tts_first_audio"|"end_to_end", ms: number, request_id: string)` helper, **When** a future feature calls it, **Then** the value lands in both (a) a `pino` log line `latency.<marker>` and (b) an in-memory histogram (1-hour rolling) readable via `/health/deep` under `latency_p50_ms`, `latency_p95_ms`.

---

## Functional Requirements

- **[FR-1] Fastify server bootstrap.** `apps/gateway/src/index.ts` starts a Fastify ^5 server on `PORT` (default `3000`), with `pino` as the logger, JSON-body parsing via `zod` for request validation, and registers the plugins below in this order: (1) request-id, (2) `@fastify/rate-limit`, (3) `fastify-sse-v2`, (4) auth middleware (bearer + ephemeral-token verifier), (5) audit-log middleware (`onResponse` hook). Build via `tsup`; test via `vitest + supertest`.
- **[FR-2] `POST /v1/session/start` endpoint.** Accepts `Authorization: Bearer <GATEWAY_BEARER>` + optional `client_caps` body; mints an HMAC-SHA-256 ephemeral token over `{bearer_hash, session_id, server_time, nonce}` with `ttl_seconds: 1800`; returns `{ ephemeral_token, ttl_seconds, server_time, session_id }`; `session_id` is UUID v7.
- **[FR-3] `POST /v1/session/refresh` endpoint.** Verifies an existing ephemeral token (including dual-secret window per US-8), checks the nonce bloom filter for replay (US-6), and mints a new token with a fresh nonce; returns the same shape as `/v1/session/start`.
- **[FR-4] `@fastify/rate-limit` plugin configuration.** Independent counters per `bearer`, `session_id`, `ip` with the budgets in `architecture.md §7` *Rate limiting*. Threshold-breach response: HTTP 429 with `{ "refusal_reason": "rate_limit", "retry_after_seconds": <int> }` and the current ephemeral token voided. Budgets tunable via Fly secrets `RATE_LIMIT_BEARER_DAILY`, `RATE_LIMIT_BEARER_30D`.
- **[FR-5] Bearer-extractability compensating control.** The per-bearer rate cap (US-2) is the **named** compensating control for the F-M-06 residual risk (`architecture.md §7` *Bearer extractability — residual risk acknowledgement*). The boot log emits a single `info` line `bearer_extractability_posture: supervised_demo_only` so the operator never deploys this gateway in a public-distribution stance without explicitly flipping the posture flag.
- **[FR-6] Audit-log writer (`better-sqlite3`).** Append-only writes to `apps/gateway/data/audit.sqlite` (path via `AUDIT_DB_PATH` env), one row per request, schema per `architecture.md §6.2`. **Single rolling DB** (not file-per-day) with a nightly `DELETE WHERE ts_received < now()-30d` job — see Open Questions Resolved §OQ-AUDIT-ROTATION. The writer never blocks the request response (best-effort via `onResponse` hook; failure increments `audit_write_failures_total` and logs at `error`).
- **[FR-7] `pino` JSON logging with request-id correlation.** Every log line within a request's scope carries `request_id`, `session_id` (when known), `route`; `request.completed` lines carry the four latency markers per US-4.
- **[FR-8] In-memory nonce bloom filter.** Sized for ~10,000 nonces with FPR ≤ 1 %; 10-minute rolling window; on hit, reject with 401 `{ "refusal_reason": "auth_replay" }`.
- **[FR-9] `GET /health` (Fly-shaped).** Returns `{ "status": "ok" }`, no auth, no DB, ≤ 5 ms p95, exempted from rate limiting. See Open Questions Resolved §OQ-HEALTH.
- **[FR-10] `GET /health/deep` (ops-gated).** Returns `{ status, uptime_s, sqlite_writable, nonce_filter_size, audit_write_failures_total, build_id }`; auth via `OPS_BEARER`; subject to rate limiting.
- **[FR-11] Configuration loader.** Boot reads `OPENAI_API_KEY`, `GATEWAY_BEARER`, `GATEWAY_TOKEN_HMAC_SECRET`, `GATEWAY_TOKEN_HMAC_SECRET_PREVIOUS?`, `OPS_BEARER`, `AUDIT_DB_PATH?`, `RATE_LIMIT_BEARER_DAILY?`, `RATE_LIMIT_BEARER_30D?`, `PORT?`, `NODE_ENV?`, `DEBUG_AUDIT_TRANSCRIPTS?`, validates via a `zod` schema, fails fast on missing required vars.
- **[FR-12] `docs/runbooks/secrets.md` runbook.** New file at the monorepo root describing the dual-secret rotation procedure (US-8). Recommended interval: **90 days**.
- **[FR-13] Dependency-allowlist check.** A vitest job (or CI step) reads `pnpm-lock.yaml` for the gateway and fails if any banned analytics SDK package name appears.
- **[FR-14] `RefusalReason` import.** All refusal-reason strings in responses (`auth_invalid`, `auth_replay`, `rate_limit`) come from the `RefusalReason` enum in `imaginary-friend-shared-types` (feature 001). No string literals in route handlers.

---

## Non-Functional Requirements

- **[NFR-1] Performance — `/health`.** ≤ 5 ms p95, ≤ 20 ms p99, on shared-cpu-1x (`architecture.md §8` Fly hosting).
- **[NFR-2] Performance — `/v1/session/start` / `/v1/session/refresh`.** ≤ 50 ms p95 (single HMAC compute + bloom-filter check + audit-log enqueue). These endpoints sit outside the §1 *streaming hot path* but inside the user-perceived "tap to start playing" window.
- **[NFR-3] Security — secret handling.** Secrets never appear in logs, never in error stack traces, never echoed in `/health/deep`. Boot-line redaction marker is `<set>` (presence only).
- **[NFR-4] Security — bearer extractability posture.** The supervised-in-person-demo posture is the only supported deployment posture for MVP (`architecture.md §7` F-M-06 closure). The gateway emits a boot warning if `NODE_ENV=production` AND `FLY_APP_NAME` does not match `^if-gateway-(staging|demo)$`.
- **[NFR-5] Reliability — audit-log non-blocking.** Audit writes MUST NOT block the request response. A failed audit write is logged at `error` and increments a counter, but does not propagate to the client.
- **[NFR-6] Observability — log line shape stability.** The four latency markers in `request.completed` lines emit `null` for absent markers (rather than omitting the field), so downstream parsers (`pino-pretty` dev, Fly log aggregator, future log-shipping) have a stable schema.
- **[NFR-7] Data-minimisation — no transcript bytes in any log.** Hard rule per `architecture.md §7` *Voice-data minimisation & retention*. Realised as the CI grep gate in [US-4] AS-3.
- **[NFR-8] Privacy — no third-party analytics SDKs.** AP-12 hard rule (`architecture.md §9 AP-12`). Realised as the dep-allowlist check (FR-13 / US-9).
- **[NFR-9] Configurability — rate-limit budgets via Fly secrets.** `RATE_LIMIT_BEARER_DAILY` and `RATE_LIMIT_BEARER_30D` override the §7 defaults (500 / 5000) without a redeploy.

---

## Non-Goals (Scope Guard)

This feature is the **auto-split sibling** of 004 — it owns transport + auth + audit + observability infrastructure but explicitly NOT the moderation sandwich.

**NOT in this feature** (these are owned by sibling/downstream features):

- **Moderation sandwich** — system-prompt assembly, pre-LLM moderation (`omni-moderation-latest`), post-LLM sliding-window moderation, refusal taxonomy populating, refusal-loop escape, crisis-topic redirect, persona-scope clause, physical-action hazard refusal. **Owned by 004-gateway-kid-safe-sandwich.**
- **`/v1/turn` streaming proxy** — the SSE event union (`token` / `cue` / `refusal` / `error`), streaming Whisper → streaming GPT → streaming TTS pipeline, `KidSafeRequest` envelope handling, animation-cue demultiplexing. **Owned by 007-voice-loop-gateway-streaming.**
- **Memory / companion endpoints** — `memory_envelope` ingestion, `MemorySnippet` shapes, `Companion` records, PII redactor. **Owned by 005-durable-kid-safe-memory** (mobile side) — the gateway is stateless w.r.t. memory; it just receives `memory_envelope` in the future `/v1/turn` envelope.
- **Vision / camera frame forwarding** — `expo-camera` capture, JPEG forwarding. Mobile owned (`architecture.md §5`).
- **TTS / STT provider implementations** — `OpenAISTTProvider`, `OpenAITTSProvider`. Concrete classes land alongside the streaming proxy in 007 (or in a sibling provider-impl feature TBD by `feature-map.md`).
- **Red-team prompt suite** — the 200-prompt adversarial suite per `vision.md SM-05`. Owned by 004 (the sandwich is what the suite tests).
- **Latency budget verification** (≤ 1.2 s p50 / < 3 s `vision.md SM-04`) — measured end-to-end with the streaming hot path live, i.e., in 007. This feature provides the **emission primitive** (US-10), not the budget assertion.
- **Public-distribution security controls** — Apple App Attest, Google Play Integrity API. Pre-recorded in `architecture.md §10 OQ-08` as future-Parent-app territory.
- **Parent-facing UI of any kind** — no Parent app exists in this project.

---

## Open Questions Resolved

### OQ-HMAC-ROTATION — `GATEWAY_TOKEN_HMAC_SECRET` rotation policy

**Decision:** Runbook + codified dual-secret rollover window. Ship a new file `docs/runbooks/secrets.md` (at the monorepo root, NOT under `apps/gateway`, because the runbook is operator-facing). The runbook prescribes a **90-day rotation cadence** under normal conditions, **immediate rotation on suspected compromise**, and a **24-hour dual-secret window** (`GATEWAY_TOKEN_HMAC_SECRET` + `GATEWAY_TOKEN_HMAC_SECRET_PREVIOUS`) for graceful rollover — long enough that any token minted just before the cutover (30-min TTL) cannot still be valid when `_PREVIOUS` is unset (24 h is ~50× safety margin).

**Rationale:** Pure runbook-only is the wrong answer because rollover-window verification must succeed against BOTH secrets while operators flip Fly secrets — that's a code change (FR-3 / US-8), not just a doc change. Codifying the dual-secret check in the verifier is the minimal-correct kernel; the runbook is the *human-readable* procedure that wraps it. 90-day cadence aligns with industry default (Mozilla server-side TLS guidance, OWASP) without being so frequent it becomes ceremonial.

### OQ-AUDIT-ROTATION — Audit-log rotation under 30-day retention

**Decision:** **Single rolling SQLite DB** (`apps/gateway/data/audit.sqlite`) with a nightly `DELETE WHERE ts_received < now() - INTERVAL 30 DAY` job, NOT file-per-day SQLite files.

**Rationale:**

- **Simpler ops** — one file to back up, one file to grep, one file to mount. File-per-day means glob queries when investigating, multiple file handles to manage, and file-rotation cron complexity.
- **Atomic queries** — investigating a regression often spans days (e.g., "was the refusal rate elevated 2026-06-03 → 2026-06-08?"). A single DB lets that be one SQL query; file-per-day needs `UNION ALL` over up to 30 attached DBs.
- **`better-sqlite3` is synchronous and embedded** — at the projected PoC scale (≤ 100 sessions × ≤ 100 turns/session × 30 days ≈ 300 k rows max), a single rolling DB with an indexed `ts_received` is well within performance budget. SQLite handles tens of millions of rows comfortably.
- **Retention is enforceable** — the `DELETE` is atomic, transactional, and produces a clear log line ("deleted N rows older than 30d"). File-per-day enforcement is "did the cron delete the right file?" which is more error-prone.
- **Investigation-hold escape hatch** — `architecture.md §6.2` allows justified retention extensions. A row-level `investigation_hold` column makes this trivial in a single rolling DB; in a file-per-day scheme it means renaming files out of the rotation glob, which is fragile.

**Trade-off acknowledged:** a single rolling DB grows then shrinks unevenly (SQLite doesn't reclaim pages by default — `VACUUM` is needed). The nightly retention job runs `PRAGMA incremental_vacuum` (with `auto_vacuum=INCREMENTAL` set at DB creation) to keep the file from growing unboundedly. This is documented in the runbook (OQ-HMAC-ROTATION's `docs/runbooks/secrets.md` co-locates the audit-log retention procedure under a sibling section, since both are operator tasks).

### OQ-HEALTH — `/health` endpoint contract

**Decision:** **Two endpoints**. `/health` is cheap, no-auth, no-DB, exempt from rate limiting — the Fly health-check shape (just `{ "status": "ok" }`). `/health/deep` is auth-gated by a separate `OPS_BEARER` (distinct from the child-app `GATEWAY_BEARER`), subject to rate limiting (with a generous ops budget), and returns the diagnostics shape (`uptime_s`, `sqlite_writable`, `nonce_filter_size`, `audit_write_failures_total`, `build_id`).

**Rationale:**

- **Conflating the two** is the classic anti-pattern: either Fly health-checks pay SQLite-write latency every 5 s (bad), or anonymous callers can fingerprint your gateway internals (worse — `nonce_filter_size` plus uptime is an OpenAI-quota-budget oracle).
- **Two bearers** (`GATEWAY_BEARER` for child app, `OPS_BEARER` for diagnostics) keeps the principle-of-least-privilege story clean: a leaked child-app bearer cannot read deep diagnostics; a leaked ops bearer cannot mint ephemeral tokens.
- **Fly's TCP-or-HTTP health-check** consumes only the cheap endpoint shape (`200 OK` body parsed loosely), so `/health` is correct for Fly orchestration; `/health/deep` is for humans + on-call runbooks.
- **Rate-limit exemption for `/health`** is necessary so a misconfigured probe loop cannot trip a 429 and take the machine out of rotation; `/health/deep` is rate-limited normally because ops calls are infrequent and predictable.

---

## Inherited Constraints (Architecture Anchors)

This feature MUST honor the following architecture sections — every spec decision above is traced to one of these anchors:

- **`architecture.md §3` Tech Stack — Backend framework row** — Fastify ^5, `fastify-sse-v2 ^4` (unscoped per F-2 closure), `@fastify/rate-limit ^10`, Node 22 LTS.
- **`architecture.md §3` Tech Stack — Auth row** — bearer + ephemeral token + the *bearer extractable, rate-limit-bounded* posture.
- **`architecture.md §3` Tech Stack — Logging row** — `pino ^10` JSON lines, request-id correlation, latency histograms, no transcripts in shipping builds.
- **`architecture.md §3` Tech Stack — Database row (gateway half)** — `better-sqlite3 ^12` file-backed audit log with daily rotation under 30-day retention.
- **`architecture.md §4` Repositories — `imaginary-friend-gateway` row** — workspace path `apps/gateway`, holds the OpenAI key (this feature does NOT exercise the key, but the secret is loaded so future features inherit it).
- **`architecture.md §5` *Responsibilities by boundary* — Audit log row, Latency instrumentation row** — gateway-owned; mobile never sees these.
- **`architecture.md §6.2` Gateway Audit Log schema** — the row shape this feature writes.
- **`architecture.md §7` *Rate limiting*** — the per-`session_id` / per-`bearer` / per-`ip` budgets are quoted verbatim into FR-4 and US-2.
- **`architecture.md §7` *Per-session ephemeral token*** — HMAC-SHA-256 binding, 30-min TTL, nonce bloom filter, rotation/revocation semantics, the JWT-vs-HMAC rationale.
- **`architecture.md §7` *Configuration / secrets*** — `.env` for local, Fly secrets for staging/demo, no secret committed; the build-time grep gate for `sk-` in mobile artifacts is sibling 002's responsibility but the gateway-side equivalent (no transcript bytes in log-format strings) lands here.
- **`architecture.md §7` *Bearer extractability — residual risk acknowledgement (F-M-06)*** — explicitly named as the residual risk this feature's rate-limit posture compensates for (FR-5).
- **`architecture.md §9 AP-12` *Analytics SDK leakage to third parties*** — realised here as FR-13 / US-9 (dep-allowlist check).
- **`scaffold-report.md` F-2 closure** — `fastify-sse-v2` (unscoped) is the registered SSE plugin. F-2 is closed; this feature consumes it via `fastify.register(fastifySseV2)`.

---

## Risks

### R-1 — Bearer extractability residual risk (medium)

The build-time-injected `GATEWAY_BEARER` is **recoverable from a rooted/jailbroken device** via `apktool` (Android APK inspection) or IPA inspection (iOS) — `architecture.md §7` F-M-06. This feature's per-bearer rate cap (500/day, 5,000/30d) is the **named compensating control** that bounds the harm of an extracted bearer to economic-tier abuse, not unbounded relay. The posture is **supervised-in-person-demo only** (`vision.md A-03` strengthened); a public-distribution stance requires Apple App Attest / Google Play Integrity API (pre-recorded in `architecture.md §10 OQ-08`, owned by the future Parent-app project).

**Mitigation enforced in this feature:**

- FR-4 rate-limit budgets matched to the §7 caps.
- NFR-4 boot warning if `NODE_ENV=production` AND the Fly app name is not `if-gateway-staging` or `if-gateway-demo`.
- Boot log line `bearer_extractability_posture: supervised_demo_only` (FR-5) so the posture is auditable in flight.

### R-2 — Analytics SDK leakage regression (medium)

`architecture.md §9 AP-12` is a hard rule: zero third-party analytics SDKs in the gateway dependency graph. A future contributor adding a "convenient" Sentry-analytics-mode or PostHog server SDK without realising the policy would silently exfiltrate request metadata under the 2025 COPPA amendments' separate-consent rule.

**Mitigation enforced in this feature:**

- FR-13 / US-9 dep-allowlist CI check on the gateway resolution in `pnpm-lock.yaml`.
- NFR-8 hard rule documented.

### R-3 — Audit-log retention policy drift (low)

The 30-day retention rule (`architecture.md §6.2`) is enforced by a nightly `DELETE`. If the cron fails silently (disk full, lock contention, NODE crash) the audit log grows past 30 days and the policy implicitly breaks. The Amazon Alexa $25 M precedent (`domain-research.md §7`) is the cautionary anchor.

**Mitigation enforced in this feature:**

- US-3 AS-2 logs the deletion count per run (so an empty deletion or a missing log line is visible).
- `/health/deep` surfaces `audit_write_failures_total` (US-5) — operators can include this in a Fly alert.
- `investigation_hold` column documented but defaults to `0`; explicit operator action is required to extend retention on any row, leaving an audit trail.

### R-4 — HMAC secret leak (medium)

If `GATEWAY_TOKEN_HMAC_SECRET` leaks (e.g., Fly secret accidentally logged), all live ephemeral tokens become forgeable.

**Mitigation enforced in this feature:**

- NFR-3 — secrets never in logs (boot redaction; never echoed in `/health/deep`).
- US-8 dual-secret rollover window so rotation is non-disruptive after detection.
- Runbook (`docs/runbooks/secrets.md`) prescribes immediate rotation on suspected compromise.

### R-5 — Nonce bloom-filter false-positive UX (low)

A ≤ 1 % FPR on the nonce bloom filter means ~1 in 100 legitimate `/v1/session/refresh` calls will be rejected as a "replay" and force a re-mint. The mobile client must handle this gracefully (already accounted for: re-mint on 401-replay is in the rotation flow per §7 *Per-session ephemeral token*).

**Mitigation enforced in this feature:**

- The bloom-filter false-positive is explicitly documented as acceptable cost in US-6 AS-2 and traced to `architecture.md §7`.
- The 30-min token TTL means re-mint cost is bounded.

### R-6 — Fastify-sse-v2 plugin API drift (low)

`fastify-sse-v2 ^4` is a community plugin (per F-2 closure). A future major-version bump may break the Fastify 5 hook integration. This feature only **registers** the plugin; it does not consume SSE routes (those are 004 / 007). Drift risk is bounded but real.

**Mitigation enforced in this feature:**

- Pin to `^4` (matches `architecture.md §3`).
- Smoke test in `vitest`: register the plugin, assert the server starts and accepts an SSE-shaped route definition without error.

---

## Success Criteria

- [ ] `pnpm --filter imaginary-friend-gateway build` succeeds (tsup bundle produced) on Node 22 LTS.
- [ ] `pnpm --filter imaginary-friend-gateway test` passes — all `vitest + supertest` tests green, including:
  - [ ] `/health` returns 200 with `{ "status": "ok" }` in ≤ 5 ms p95 (10-iteration micro-benchmark in test suite).
  - [ ] `/health/deep` returns 401 without `OPS_BEARER`; returns 200 with the documented shape with `OPS_BEARER`.
  - [ ] `POST /v1/session/start` returns 401 with no/wrong bearer.
  - [ ] `POST /v1/session/start` with valid bearer returns 200 + a valid HMAC-SHA-256 ephemeral token.
  - [ ] `POST /v1/session/refresh` accepts a fresh token, rejects a replayed nonce with 401 `auth_replay`.
  - [ ] Rate-limit 429 contract: 61 requests in 60 s per `session_id` triggers `{ "refusal_reason": "rate_limit", "retry_after_seconds": <int> }`.
  - [ ] Audit-log row written for every test request (assert via direct SQLite read in the test).
  - [ ] Dual-secret window: token minted under secret A verifies after `GATEWAY_TOKEN_HMAC_SECRET_PREVIOUS=A` is set and current secret is rotated to B.
- [ ] `pnpm --filter imaginary-friend-gateway dep-allowlist` (or equivalent CI step) fails if a banned analytics SDK is added; passes on the current dependency graph.
- [ ] `docs/runbooks/secrets.md` exists at the monorepo root and documents 90-day rotation cadence + 24-hour dual-secret window + audit-log retention procedure.
- [ ] Boot log on a fresh `pnpm --filter imaginary-friend-gateway dev` includes `build_id`, `node_version`, `fastify_version`, `bearer_extractability_posture: supervised_demo_only`, and `<set>` markers (never values) for every secret.
- [ ] No transcript-related fields (`audio_b64`, `transcript`, `frame_b64`) appear in any log-format string under `apps/gateway/src/**` (CI grep gate green).
- [ ] `pnpm --filter imaginary-friend-gateway typecheck` passes against `imaginary-friend-shared-types` (feature 001) — `RefusalReason` enum is imported, not duplicated.

---

## Open Questions (Remaining)

*None at spec time — the three project-level open questions (`feature-map.md` line ~201) are resolved above in §Open Questions Resolved.*

Possible **research-phase** questions for `crispy-research` to confirm (not blockers; will be answered by blind code analysis):

- Exact Fastify ^5 hook order for `onRequest` → `preHandler` → `onResponse` w.r.t. `@fastify/rate-limit` plugin internals (does the rate-limit hook fire before `preHandler` so the audit-log middleware sees the 429 path?).
- `fastify-sse-v2 ^4` registration shape for Fastify 5 (does it require any options the smoke test must pass?).
- `better-sqlite3 ^12` `auto_vacuum=INCREMENTAL` + `PRAGMA incremental_vacuum` interaction with the nightly `DELETE` job (correctness, not performance).
- Whether `pino ^10`'s `child` logger pattern is the right shape for request-id correlation in Fastify ^5, or whether Fastify's built-in `request.log` already supplies that.

---

## Notes for Downstream Phases

- **Research (next phase):** scope is the gateway scaffold under `apps/gateway` plus the `architecture.md §7` cross-cutting rules; do NOT inspect 004 / 005 / 007 territory (moderation, memory, streaming) — those are sibling features owned elsewhere.
- **Intent / Outline:** the six estimated slices from `project-manifest.yaml feature_graph[003].estimated_slices: 6` plausibly decompose as: (1) Fastify+pino+request-id bootstrap, (2) audit-log writer + nightly retention, (3) `/health` + `/health/deep`, (4) `POST /v1/session/start` + HMAC + nonce filter, (5) `POST /v1/session/refresh` + dual-secret window, (6) `@fastify/rate-limit` + 429 contract + token-voiding. Slice ordering is Outline's decision, not Spec's.
- **Plan:** the dep-allowlist check (FR-13) and the `docs/runbooks/secrets.md` runbook (FR-12) are real deliverables — Plan must allocate file-level tasks for them, not handwave them as "operational".
