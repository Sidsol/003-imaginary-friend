# Tasks: 003 — Gateway Foundation and Auth

| Field         | Value                                                                          |
|---------------|--------------------------------------------------------------------------------|
| Feature       | `003-gateway-foundation-and-auth` (project `003-imaginary-friend`)             |
| Source plan   | `plan.md` (this folder)                                                        |
| Total tasks   | **73** across 6 slices (S1 → S2 → S3 → {S4 ∥ S5} → S6)                          |
| Commits       | 6 (one per slice)                                                              |
| Ordering rule | L3 behaviour-ordered within slice (test ▶ impl per behaviour, not horizontal)  |

## Legend

| Symbol | Meaning                                                              |
|--------|----------------------------------------------------------------------|
| **P1** | Must-have for the slice to close (blocking)                          |
| **P2** | Should-have; deferring breaks at most one user story but not the FR  |
| **P3** | Nice-to-have polish                                                  |
| ⫷⫸    | Marker for "tests written before impl" pair (behaviour-ordered)      |
| ║      | `parallel: true` — task may run concurrently with siblings           |
| 🔒     | Touches frozen interface seam (`auth.ts`, `audit-log.ts`)            |

> Slices run sequentially with one exception: **S4 and S5 form a parallel pair
> after S3 closes** (outline.md §Slice Dependency Graph). Within S4 and S5
> several tasks are themselves `parallel: true` and can be claimed by separate
> implementers as long as the file-overlap caveat in §Parallel Opportunities
> is honoured.

---

## Slice S1 — Bootstrap + observability + AP-12 + reviewer gates

**Story coverage:** US-1, US-7, US-9.
**Closes:** F-G-01, F-G-02, F-G-03, F-G-11.

| ID        | Pri | ║ | Description                                                                                                       | Files                                                  | depends_on              |
|-----------|-----|---|-------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------|-------------------------|
| T-S1-01   | P1  |   | Add `"packageManager": "pnpm@<paste from pnpm --version>"` to root `package.json` (F-G-03)                         | `imaginary-friend/package.json`                        | —                       |
| T-S1-02   | P1  |   | Add `uuid@^11`, `imaginary-friend-shared-types: workspace:*`, devDep `@types/better-sqlite3@^7.6` to gateway pkg (F-G-01/02/11) | `apps/gateway/package.json`                            | T-S1-01                 |
| T-S1-03   | P1  |   | Create `.env.example` documenting NODE_ENV, PORT, LOG_LEVEL, OPENAI_API_KEY, GATEWAY_BEARER, GATEWAY_TOKEN_HMAC_SECRET, OPS_BEARER, AUDIT_DB_PATH | `apps/gateway/.env.example`                            | T-S1-02                 |
| T-S1-04   | P1  |   | Create zod env schema (`schemas/config.ts`)                                                                       | `apps/gateway/src/schemas/config.ts`                   | T-S1-02                 |
| T-S1-05   | P1  |   | Create `config.ts` loader calling schema.parse(process.env) → typed AppConfig                                     | `apps/gateway/src/config.ts`                           | T-S1-04                 |
| T-S1-06   | P1  |   | Create `plugins/request-id.ts` wrapping `Fastify({ genReqId: () => uuidv7() })`                                   | `apps/gateway/src/plugins/request-id.ts`               | T-S1-02                 |
| T-S1-07   | P1  |   | Create `plugins/observability.ts`: pino transport + redact list for `audio_b64`, `transcript`, `frame_b64`, `req.headers.authorization` | `apps/gateway/src/plugins/observability.ts`            | T-S1-02                 |
| T-S1-08 ⫷ | P1  | ║ | Write `tests/ap-12.test.ts` (banned literals: `'openai/realtime'`, `whisper`, `gpt-4o-realtime`, `fastify-sse-v2 imported outside plugins/sse.ts`) | `apps/gateway/tests/ap-12.test.ts`                     | T-S1-02                 |
| T-S1-09 ⫷ | P1  | ║ | Write `tests/no-transcript-bytes-in-logs.test.ts` (SR-002 — AST scan of pino call args for forbidden keys)         | `apps/gateway/tests/no-transcript-bytes-in-logs.test.ts` | T-S1-02                 |
| T-S1-10 ⫷ | P1  | ║ | Write `tests/dep-allowlist.test.ts` (SR-003 — broad banned list: mixpanel, amplitude, @amplitude/*, @segment/*, firebase-analytics, posthog-node, posthog-js, heap-api, @sentry/*) | `apps/gateway/tests/dep-allowlist.test.ts`             | T-S1-02                 |
| T-S1-11 ⫷ | P1  |   | Write `tests/health-cheap.test.ts` (200 + shape, asserts NO SQLite open)                                          | `apps/gateway/tests/health-cheap.test.ts`              | T-S1-07                 |
| T-S1-12 ⫸ | P1  |   | Create `routes/health.ts` (GET /health cheap)                                                                      | `apps/gateway/src/routes/health.ts`                    | T-S1-11                 |
| T-S1-13   | P1  |   | Create `server.ts buildServer(config)` wiring observability → request-id → routes                                  | `apps/gateway/src/server.ts`                           | T-S1-06, T-S1-07, T-S1-12 |
| T-S1-14 ⫷ | P1  |   | Write `tests/boot-log.test.ts` subset (build_id, node_version, fastify_version)                                    | `apps/gateway/tests/boot-log.test.ts`                  | T-S1-13                 |
| T-S1-15 ⫸ | P1  |   | Rewrite `src/index.ts`: SR-007 dev-only `await import('dotenv/config')` + emit warn line + `buildServer(loadConfig()).listen()` | `apps/gateway/src/index.ts`                            | T-S1-14                 |
| T-S1-16   | P2  | ║ | Write `tests/health-cheap-no-ratelimit.test.ts` (F-9 — 100 rapid `GET /health` → 0 × 429; proves per-route `{ config: { rateLimit: false } }` override; US-5 AS-1 / NFR-1) | `apps/gateway/tests/health-cheap-no-ratelimit.test.ts` | T-S1-15                 |

**Slice S1 validation.**

```powershell
pnpm --filter imaginary-friend-gateway typecheck
pnpm --filter imaginary-friend-gateway test
pnpm --filter imaginary-friend-gateway build
```

**Commit.** `feat(gateway): scaffold buildServer, /health (cheap), pino+UUID-v7 reqId, AP-12 + no-transcript CI gates`

---

## Slice S2 — Audit log plugin + latency histogram

**Story coverage:** US-3, US-10.

| ID        | Pri | ║ | Description                                                                                              | Files                                                | depends_on                  |
|-----------|-----|---|----------------------------------------------------------------------------------------------------------|------------------------------------------------------|-----------------------------|
| T-S2-01   | P1  |   | Create `schemas/audit-row.ts` (**all §6.2 columns** explicit: `request_id`, `session_id`, `ts_received`, `model_id?`, `input_moderation?`, `output_moderation?`, `refusal_reason?`, `latency_ms?`, `error?`, `investigation_hold` defaulting 0; **plus SR-001 extensions** `kind`={session_start,session_start_unauthorized,session_refreshed,ephemeral_replay_rejected,rate_limit_breach,request_completed,request_error}, `key_class`={session_id,bearer_daily,bearer_30d,ip}.optional() — `key_class` set only on `rate_limit_breach` rows) | `apps/gateway/src/schemas/audit-row.ts`              | T-S1-15                     |
| T-S2-02   | P1  |   | Create `schemas/latency-markers.ts` (LatencyMarkers shape — matches OpenAPI contract)                     | `apps/gateway/src/schemas/latency-markers.ts`        | T-S1-15                     |
| T-S2-03 ⫷ | P1  |   | Write `tests/latency-histogram.test.ts` (empty→{n:0}; ordering invariant p99≥p95≥p50; metric isolation)   | `apps/gateway/tests/latency-histogram.test.ts`       | T-S2-02                     |
| T-S2-04 ⫸ | P1  |   | Create `lib/latency-histogram.ts` (ring buffer per metric, `snapshot()` returns p50/p95/p99/n)            | `apps/gateway/src/lib/latency-histogram.ts`          | T-S2-03                     |
| T-S2-05   | P1  |   | Create `lib/retention.ts` (`pruneOlderThan(db, days=30)` — spec authoritative; preserves `investigation_hold=1` rows; logs deletion count via `pino.info({ kind: 'audit_retention', deleted: N })`; then calls `db.pragma('incremental_vacuum')` — NOTE: better-sqlite3 has NO `db.incremental_vacuum()` method, only the pragma) | `apps/gateway/src/lib/retention.ts`                  | T-S2-01                     |
| T-S2-06 ⫷ | P1  |   | Write `tests/audit-log-plugin.test.ts` (WAL set, auto_vacuum=INCREMENTAL set BEFORE first CREATE TABLE, SR-001 enums enforced, onResponse writes a row for /health, retention deletes old rows past 30d) 🔒 | `apps/gateway/tests/audit-log-plugin.test.ts`        | T-S2-01, T-S2-05            |
| T-S2-07 ⫸ | P1  |   | Create `plugins/audit-log.ts` (better-sqlite3 WAL + auto_vacuum=INCREMENTAL, prepared insert, `audit.record` + `audit.countSessionEvents` decorators, global onResponse hook) 🔒 | `apps/gateway/src/plugins/audit-log.ts`              | T-S2-06                     |
| T-S2-08   | P1  |   | Modify `plugins/observability.ts` to wire `app.decorate('latency', createLatencyHistogram())`             | `apps/gateway/src/plugins/observability.ts`          | T-S2-04, T-S2-07            |
| T-S2-09   | P1  |   | Modify `server.ts` — register audit-log between request-id and routes (CC-1 plugin order)                 | `apps/gateway/src/server.ts`                         | T-S2-07                     |
| T-S2-10 ⫷ | P1  | ║ | Write `tests/audit-retention.test.ts` (**F-4** — seeds rows 31d / 30d / 29d / 100d+investigation_hold=1; runs `pruneOlderThan(db, 30)`; asserts cutoff respects hold, deletion count logged via `pino.info`, file size shrinks via `db.pragma('incremental_vacuum')`) | `apps/gateway/tests/audit-retention.test.ts`         | T-S2-07                     |
| T-S2-11 ⫷ | P1  | ║ | Write `tests/audit-write-failure-best-effort.test.ts` (**F-5** — close DB handle / stub `audit.record` throw → request still returns 200; `audit_write_failures_total` increments; `pino.error({ kind: 'audit_write_failed' })` emitted; spec NFR-5) | `apps/gateway/tests/audit-write-failure-best-effort.test.ts` | T-S2-09                     |
| T-S2-12 ⫷ | P1  | ║ | Write `tests/latency-log-line.test.ts` (**F-6** — `request.completed` pino line emits all 4 fields `stt_ms`, `llm_ttft_ms`, `tts_first_audio_ms`, `end_to_end_ms`; absent markers serialized as JSON `null`, NOT omitted; spec NFR-6) | `apps/gateway/tests/latency-log-line.test.ts`        | T-S2-09                     |

**Slice S2 validation.** Same three commands. **Commit.** `feat(gateway): audit-log plugin (better-sqlite3 WAL + retention) + latency histogram`

---

## Slice S3 — Bearer auth + HMAC + nonce filter + POST /v1/session/start

**Story coverage:** US-2 (happy), US-3 (refusal), US-6 (nonce primitive).
**Freezes:** `plugins/auth.ts` interface seam for S4/S5.

| ID        | Pri | ║ | Description                                                                                              | Files                                                | depends_on                       |
|-----------|-----|---|----------------------------------------------------------------------------------------------------------|------------------------------------------------------|----------------------------------|
| T-S3-01 ⫷ | P1  |   | Write `tests/ephemeral-token.test.ts` (sign→verify round-trip, wrong-secret, tampered-payload, expired)   | `apps/gateway/tests/ephemeral-token.test.ts`         | T-S2-09                          |
| T-S3-02 ⫸ | P1  |   | Create `lib/ephemeral-token.ts` (HMAC-SHA256, base64url, constant-time compare; signature `sign(payload, secret)`, `verify(token, secret, prevSecret?)`) | `apps/gateway/src/lib/ephemeral-token.ts`            | T-S3-01                          |
| T-S3-03 ⫷ | P1  |   | Write `tests/nonce-filter.test.ts` (LRU eviction at capacity, seen-after-add)                             | `apps/gateway/tests/nonce-filter.test.ts`            | T-S2-09                          |
| T-S3-04 ⫸ | P1  |   | Create `lib/nonce-filter.ts` (`createNonceFilter(capacity=10_000)` → `{ add, seen }`)                     | `apps/gateway/src/lib/nonce-filter.ts`               | T-S3-03                          |
| T-S3-05 ⫷ | P1  |   | Write `tests/token-hash.test.ts` (deterministic, distinct inputs→distinct outputs, hex length)            | `apps/gateway/tests/token-hash.test.ts`              | T-S2-09                          |
| T-S3-06 ⫸ | P1  |   | Create `lib/token-hash.ts` (SHA-256 hex; consumers tag `key_class`)                                       | `apps/gateway/src/lib/token-hash.ts`                 | T-S3-05                          |
| T-S3-07   | P1  |   | Create `schemas/session-envelope.ts` (re-export/wrap shared-types `SessionEnvelope`; locks contract)      | `apps/gateway/src/schemas/session-envelope.ts`       | T-S3-02                          |
| T-S3-08   | P1  |   | Create `plugins/auth.ts` — **FROZEN SEAM**: `bearerOk(req)`, `voidEphemeral(session_id): void` stub, onRequest handler for `/v1/session/start` (bearer-only) 🔒 | `apps/gateway/src/plugins/auth.ts`                   | T-S3-02, T-S3-04, T-S3-06        |
| T-S3-09 ⫷ | P1  |   | Write `tests/session-start.test.ts` (200 happy + envelope; 401 missing/invalid bearer → **wire body** `{ error: 'auth_invalid' }` matches `AuthInvalidError` per amended CC-7 — gateway-local `error` field, NOT `RefusalReason`; audit row written with `kind='session_start'` or `kind='session_start_unauthorized'` + audit-only `refusal_source='gateway_bearer'`) | `apps/gateway/tests/session-start.test.ts`           | T-S3-08                          |
| T-S3-10 ⫸ | P1  |   | Create `routes/session.ts` with `POST /v1/session/start` handler                                          | `apps/gateway/src/routes/session.ts`                 | T-S3-09                          |
| T-S3-11   | P1  |   | Modify `server.ts` to register auth plugin + session route (positioned per CC-1)                          | `apps/gateway/src/server.ts`                         | T-S3-10                          |
| T-S3-12   | P1  |   | Write `tests/refusal-source-coverage.test.ts` (maps every 401/403 path in S3 to its **audit-row `refusal_source`** column value — audit-only enum `{gateway_bearer, ephemeral_replay, rate_limit}`; distinct from the wire body which uses the `error` field on 401 and `refusal_reason` on 429; extended in S5 to cover 429)   | `apps/gateway/tests/refusal-source-coverage.test.ts` | T-S3-11                          |

**Slice S3 validation.** Same three commands. **Commit.** `feat(gateway): bearer auth + HMAC + nonce bloom filter + POST /v1/session/start`

---

## Slice S4 — POST /v1/session/refresh + dual-secret rotation + replay + runbook  ║ parallel with S5

**Story coverage:** US-4, US-6 (replay), US-8 (dual-secret).
**Frozen-seam edits:** `plugins/auth.ts` adds the refresh `onRequest` handler in a section disjoint from S5's `voidEphemeral` body edit (see §Parallel Opportunities).

| ID        | Pri | ║ | Description                                                                                              | Files                                                | depends_on                       |
|-----------|-----|---|----------------------------------------------------------------------------------------------------------|------------------------------------------------------|----------------------------------|
| T-S4-01   | P1  | ║ | Modify `.env.example` to add `GATEWAY_TOKEN_HMAC_SECRET_PREV` (optional)                                  | `apps/gateway/.env.example`                          | T-S3-12                          |
| T-S4-02   | P1  | ║ | Modify `schemas/config.ts` to add `GATEWAY_TOKEN_HMAC_SECRET_PREV: z.string().optional()`                 | `apps/gateway/src/schemas/config.ts`                 | T-S4-01                          |
| T-S4-03 ⫷ | P1  | ║ | Write `tests/rotation.test.ts` (token signed with PREV verifies; with neither fails; current-only mode still works) | `apps/gateway/tests/rotation.test.ts`                | T-S4-02                          |
| T-S4-04 ⫷ | P1  | ║ | Write `tests/session-refresh.test.ts` (200 happy + envelope; 401 expired; 401 missing token)              | `apps/gateway/tests/session-refresh.test.ts`         | T-S3-12                          |
| T-S4-05 ⫷ | P1  | ║ | Write `tests/replay-protection.test.ts` (nonce reuse → 401 **wire body** `{ error: 'auth_replay' }` (gateway-local, per amended CC-7) + audit row `kind='ephemeral_replay_rejected'`, audit-only `refusal_source='ephemeral_replay'`) | `apps/gateway/tests/replay-protection.test.ts`       | T-S3-12                          |
| T-S4-06 ⫸ | P1  |   | Modify `plugins/auth.ts` — **DISJOINT SECTION FROM S5**: add `/v1/session/refresh` onRequest, dual-secret verify, replay check, set `req.kidsafe` 🔒 | `apps/gateway/src/plugins/auth.ts`                   | T-S4-03, T-S4-04, T-S4-05        |
| T-S4-07   | P1  |   | Modify `routes/session.ts` to add `POST /v1/session/refresh` handler (rotates nonce, issues new token, audit row `kind='session_refreshed'`) | `apps/gateway/src/routes/session.ts`                 | T-S4-06                          |
| T-S4-08   | P2  | ║ | Create `docs/runbooks/secrets.md` (FR-12 — rotation steps: set PREV → roll CURRENT → wait T_max_session_ttl → unset PREV; security caveats) | `docs/runbooks/secrets.md`                           | T-S4-07                          |

**Slice S4 validation.** Same three commands. **Commit.** `feat(gateway): POST /v1/session/refresh + dual-secret rotation + replay protection + secrets runbook`

---

## Slice S5 — @fastify/rate-limit + 429 contract + voidEphemeral + X-Session-Id  ║ parallel with S4

**Story coverage:** US-5, US-6 (voidEphemeral body), US-3 (429 audit row).
**Frozen-seam edits:** fills `voidEphemeral` body S3 stubbed; adds `audit_session_id_idx` (additive DDL, no row-shape change).

| ID        | Pri | ║ | Description                                                                                              | Files                                                | depends_on                                                    |
|-----------|-----|---|----------------------------------------------------------------------------------------------------------|------------------------------------------------------|----------------------------------------------------------------|
| T-S5-01   | P1  | ║ | Modify `.env.example` to add six `RATE_LIMIT_*` env vars (SESSION_PER_MIN=60, SESSION_PER_HOUR=200, SESSION_CUMULATIVE=1000, BEARER_DAILY=500, BEARER_30D=5000, IP_PER_MIN=30) | `apps/gateway/.env.example`                          | T-S3-12                                                        |
| T-S5-02   | P1  | ║ | Modify `schemas/config.ts` to add the six `RATE_LIMIT_*` numeric env vars with defaults                   | `apps/gateway/src/schemas/config.ts`                 | T-S5-01                                                        |
| T-S5-03 ⫷ | P1  | ║ | Write `tests/rate-limit-per-session.test.ts` (61st req/min → 429; envelope matches `RateLimitError`)      | `apps/gateway/tests/rate-limit-per-session.test.ts`  | T-S3-12                                                        |
| T-S5-04 ⫷ | P1  | ║ | Write `tests/rate-limit-cumulative.test.ts` (seed 1000 audit rows; 1001st request → 429 via `audit.countSessionEvents`) | `apps/gateway/tests/rate-limit-cumulative.test.ts`   | T-S3-12                                                        |
| T-S5-05 ⫷ | P1  | ║ | Write `tests/rate-limit-per-bearer.test.ts` (501st/day → 429, `key_class='bearer_daily'`)                 | `apps/gateway/tests/rate-limit-per-bearer.test.ts`   | T-S3-12                                                        |
| T-S5-06 ⫷ | P1  | ║ | Write `tests/rate-limit-per-ip.test.ts` (31st/min → 429, `key_class='ip'`)                                | `apps/gateway/tests/rate-limit-per-ip.test.ts`       | T-S3-12                                                        |
| T-S5-07 ⫷ | P1  | ║ | Write `tests/rate-limit-headers.test.ts` (`retry_after_seconds` field, `Retry-After` HTTP header, `X-Session-Id` echo on every response) | `apps/gateway/tests/rate-limit-headers.test.ts`      | T-S3-12                                                        |
| T-S5-08   | P1  |   | Modify `plugins/audit-log.ts` — add `CREATE INDEX IF NOT EXISTS audit_session_id_idx ON audit(session_id, ts_received)` (additive DDL only) 🔒 | `apps/gateway/src/plugins/audit-log.ts`              | T-S5-04                                                        |
| T-S5-09 ⫸ | P1  |   | Create `plugins/rate-limit.ts` (multi-axis: session/bearer/ip per-axis limiters + cumulative-via-audit COUNT; on breach emit `RateLimitError` envelope with `refusal_reason: RefusalReason.rate_limit` (the ONE enum value this feature emits on the wire), `Retry-After` header, audit row `kind='rate_limit_breach'`+ `key_class`) | `apps/gateway/src/plugins/rate-limit.ts`             | T-S5-02, T-S5-03, T-S5-04, T-S5-05, T-S5-06, T-S5-07, T-S5-08, T-S5-15, T-S5-16  |
| T-S5-10   | P1  |   | Modify `plugins/auth.ts` — **DISJOINT SECTION FROM S4**: fill `voidEphemeral(session_id)` body (`nonceFilter.add(deriveNonceForSession(session_id))`) 🔒 | `apps/gateway/src/plugins/auth.ts`                   | T-S5-09                                                        |
| T-S5-11   | P1  |   | Modify `routes/session.ts` to wire `X-Session-Id` response header on every `/v1/session/*` response (CC-2) | `apps/gateway/src/routes/session.ts`                 | T-S5-10                                                        |
| T-S5-12   | P1  |   | Modify `server.ts` — register `rate-limit` between `audit-log` and `auth` (CC-1 plugin order)             | `apps/gateway/src/server.ts`                         | T-S5-11                                                        |
| T-S5-13   | P2  |   | Modify `tests/refusal-source-coverage.test.ts` to extend with the 429 audit-only column `refusal_source='rate_limit'` (the wire 429 body keeps `refusal_reason: RefusalReason.rate_limit` per amended CC-7) | `apps/gateway/tests/refusal-source-coverage.test.ts` | T-S5-12                                                        |
| T-S5-14   | P1  | ║ | Write `tests/refusal-reason-source.test.ts` (**F-1 / CC-7** — TypeScript compiler-API source-scan; fails if any string literal matching `RefusalReason.options` appears in `apps/gateway/src/**/*.ts` outside an import of `imaginary-friend-shared-types`. Scope = `refusal_reason` literals only — `error`-field literals `auth_invalid` / `auth_replay` are deliberately NOT in scope per amended CC-7) | `apps/gateway/tests/refusal-reason-source.test.ts`   | T-S5-12                                                        |
| T-S5-15 ⫷ | P1  | ║ | Write `tests/rate-limit-bearer-30d.test.ts` (**F-2** — `vi.useFakeTimers()` + 5001 requests across 30 days; 5001st → 429 + audit `kind='rate_limit_breach'`, `key_class='bearer_30d'`; asserts 30-day bucket independent from daily bucket) | `apps/gateway/tests/rate-limit-bearer-30d.test.ts`   | T-S3-12                                                        |
| T-S5-16 ⫷ | P1  | ║ | Write `tests/rate-limit-env-override.test.ts` (**F-3** — boots `buildServer` with `RATE_LIMIT_BEARER_DAILY=100` AND `RATE_LIMIT_BEARER_30D=1000`; asserts 101st req/day → 429 AND 1001st req/30d → 429, lower caps honored, defaults 500/5000 NOT used; spec US-2 AS-5 / NFR-9) | `apps/gateway/tests/rate-limit-env-override.test.ts` | T-S3-12                                                        |

**Slice S5 validation.** Same three commands. **Commit.** `feat(gateway): @fastify/rate-limit + 429 contract + voidEphemeral + X-Session-Id header wire`

---

## Slice S6 — /health/deep + SSE smoke + posture marker + acceptance

**Story coverage:** US-1 (full boot log), US-5 (deep health), US-10 (latency snapshot), AP-12 final.

| ID        | Pri | ║ | Description                                                                                              | Files                                                | depends_on                  |
|-----------|-----|---|----------------------------------------------------------------------------------------------------------|------------------------------------------------------|-----------------------------|
| T-S6-01   | P1  |   | Create `plugins/sse.ts` (fastify-sse-v2 register-only — proves wiring without doing realtime)             | `apps/gateway/src/plugins/sse.ts`                    | T-S4-08, T-S5-13            |
| T-S6-02 ⫷ | P1  |   | Write `tests/sse-smoke.test.ts` (plugin registers; route count unchanged)                                 | `apps/gateway/tests/sse-smoke.test.ts`               | T-S6-01                     |
| T-S6-03 ⫷ | P1  |   | Write `tests/health-deep.test.ts` (401 without ops bearer; 200 with ops bearer; `HealthDeep` shape — `p50/p95/p99` numeric, `audit_rows_total` numeric, `sqlite_status: "ok"`) | `apps/gateway/tests/health-deep.test.ts`             | T-S6-01                     |
| T-S6-04 ⫸ | P1  |   | Modify `routes/health.ts` to add `GET /health/deep` (ops-bearer protected; returns `HealthDeep`)          | `apps/gateway/src/routes/health.ts`                  | T-S6-03                     |
| T-S6-05   | P1  |   | Modify `server.ts` — register sse plugin + `/health/deep` route                                           | `apps/gateway/src/server.ts`                         | T-S6-04                     |
| T-S6-06   | P1  |   | Modify `src/index.ts` to emit full 11-field CC-8 boot log (incl. `bearer_extractability_posture: "supervised_demo_only"` + `<set>` markers for all secrets) | `apps/gateway/src/index.ts`                          | T-S6-05                     |
| T-S6-07   | P1  |   | Modify `tests/boot-log.test.ts` to assert the full 11-field form                                          | `apps/gateway/tests/boot-log.test.ts`                | T-S6-06                     |
| T-S6-08   | P1  |   | Write `tests/acceptance.test.ts` walking spec.md SC-1..SC-7 (boot, start, refresh, rate-limit, refusal, retention, latency) | `apps/gateway/tests/acceptance.test.ts`              | T-S6-07                     |
| T-S6-09   | P1  | ║ | Write `tests/boot-log-production-mismatch.test.ts` (**F-7** — boots `buildServer` with `NODE_ENV=production` + `FLY_APP_NAME=foobar-prod` → expect pino `warn` line `{ kind: 'production_environment_mismatch', fly_app_name: 'foobar-prod' }`; second variant with `FLY_APP_NAME=if-gateway-demo` → expect NO such warn; spec NFR-4) | `apps/gateway/tests/boot-log-production-mismatch.test.ts` | T-S6-06                     |

**Slice S6 validation.**

```powershell
pnpm --filter imaginary-friend-gateway typecheck
pnpm --filter imaginary-friend-gateway test
pnpm --filter imaginary-friend-gateway build
pnpm turbo run test --filter=imaginary-friend-gateway   # root smoke
```

**Commit.** `feat(gateway): /health/deep + SSE smoke + bearer-extractability posture marker + acceptance`

---

## Execution Order

```
[S1: T-S1-01 → T-S1-16]      sequential within S1 (note: T-S1-08/09/10 are CI-gate test files that may be authored in parallel with each other; T-S1-16 (F-9) is a P2 parallel test that ships in S1 but becomes meaningful after S5 wires the rate-limit plugin)
   ↓
[S2: T-S2-01 → T-S2-12]      sequential core within S2 (T-S2-10/11/12 are parallel-safe tests added by reviewer fixes F-4/F-5/F-6)
   ↓
[S3: T-S3-01 → T-S3-12]      sequential within S3 (T-S3-01/03/05 lib unit-test pairs may run parallel with each other)
   ↓
[S4 ║ S5]                    parallel slice pair after S3 — see §Parallel Opportunities for file-overlap caveat
   ↓
[S6: T-S6-01 → T-S6-09]      sequential within S6 (T-S6-09 (F-7) parallel-safe after T-S6-06)
```

---

## Parallel Opportunities

### Slice-level (the only one)

**{S4 ∥ S5}** — both depend on S3, neither depends on the other. Outline marks
them parallelizable.

### Inside the parallel pair

S4 and S5 each have multiple `║` (parallel: true) tasks that can be claimed by
separate implementers:

| S4 parallel-safe                              | S5 parallel-safe                                                |
|-----------------------------------------------|-----------------------------------------------------------------|
| T-S4-01 (.env.example)                        | T-S5-01 (.env.example)                                          |
| T-S4-02 (config.ts)                           | T-S5-02 (config.ts)                                             |
| T-S4-03 (rotation.test)                       | T-S5-03 (rate-limit-per-session.test)                           |
| T-S4-04 (session-refresh.test)                | T-S5-04 (rate-limit-cumulative.test)                            |
| T-S4-05 (replay-protection.test)              | T-S5-05 (rate-limit-per-bearer.test)                            |
| T-S4-08 (runbook)                             | T-S5-06 (rate-limit-per-ip.test)                                |
|                                               | T-S5-07 (rate-limit-headers.test)                               |
|                                               | T-S5-14 (refusal-reason-source.test, F-1 / CC-7)                |
|                                               | T-S5-15 (rate-limit-bearer-30d.test, F-2)                       |
|                                               | T-S5-16 (rate-limit-env-override.test, F-3)                     |

### File-overlap caveats (must serialise on these)

1. **`apps/gateway/src/plugins/auth.ts`** — S4 (T-S4-06) and S5 (T-S5-10) both edit this file. **Edits land in disjoint sections**: S4 adds the `/v1/session/refresh` `onRequest` handler; S5 fills the `voidEphemeral` body that S3 left stubbed. `crispy-implement` MUST use line-range-aware conflict detection OR serialise T-S4-06 before T-S5-10 on this file. All earlier S4/S5 tasks (the `║` rows above) are unaffected.
2. **`apps/gateway/src/routes/session.ts`** — S4 (T-S4-07) adds the refresh handler; S5 (T-S5-11) adds the `X-Session-Id` response-header wire. Same mitigation as `auth.ts`.
3. **`apps/gateway/.env.example`** — Both T-S4-01 and T-S5-01 append to this file. Conflict-free if appends are scoped to disjoint sections; otherwise serialise.
4. **`apps/gateway/src/schemas/config.ts`** — Both T-S4-02 and T-S5-02 add new zod fields. Disjoint additions; conflict-free if implementer appends.

All test files in S4 vs S5 are disjoint; no parallel restriction applies to them.

### Parallel task count (machine-readable summary)

- Tasks in the parallel slice pair {S4 ∪ S5}: **24** (8 + 16).
- Tasks marked `parallel: true` (║ in this doc): **24** (4 in S1 + 3 in S2 + 6 in S4 + 10 in S5 + 1 in S6).

---

## Estimation Summary

| Slice | Tasks | P1 | P2 | P3 | Parallel-marked | Frozen-seam tasks (🔒) |
|-------|-------|----|----|----|----------------|------------------------|
| S1    | 16    | 15 | 1  | 0  | 4              | 0                      |
| S2    | 12    | 12 | 0  | 0  | 3              | 2 (T-S2-06, T-S2-07)   |
| S3    | 12    | 12 | 0  | 0  | 0              | 1 (T-S3-08)            |
| S4    | 8     | 7  | 1  | 0  | 6              | 1 (T-S4-06)            |
| S5    | 16    | 15 | 1  | 0  | 10             | 2 (T-S5-08, T-S5-10)   |
| S6    | 9     | 9  | 0  | 0  | 1              | 0                      |
| **Σ** | **73** | **70** | **3** | **0** | **24** (║) | **6** (🔒)           |

Reviewer-mandated baked-in items: SR-001 in T-S2-01/T-S2-06; SR-002 in T-S1-09; SR-003 in T-S1-10; F-G-01/02/03/11 in T-S1-01/T-S1-02. **Plan-phase reviewer fixes** (autopilot retry-once): CR-PLAN-CRIT-1 (amended CC-7 + contract) realised by T-S5-14; SR-PLAN-F-1 in T-S5-14; F-2 in T-S5-15; F-3 in T-S5-16; F-4 in T-S2-10; F-5 in T-S2-11; F-6 in T-S2-12; F-7 in T-S6-09; F-8 (retention 30d) in T-S2-05/T-S2-06; F-9 in T-S1-16; F-10 (column list) in T-S2-01.

---

## Cross-Reference

- **Plan source:** `plan.md` (this folder) — see §10 for the canonical machine-readable `task_graph` block.
- **Slice definitions:** `outline.md` §S1..§S6.
- **Reviewer gates:** `review-gates.yaml` (SR-001..SR-007 + AP-12 + F-G-* — all bound to tasks above).
- **API contract:** `contracts/session-api.yaml` (OpenAPI 3.1) — enforced by tests in S3 (session-start envelope), S4 (refresh envelope), S5 (`RateLimitError` envelope), S6 (`HealthDeep` envelope).
