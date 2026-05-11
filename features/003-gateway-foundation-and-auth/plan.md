# Implementation Plan: 003 — Gateway Foundation and Auth

| Field            | Value                                                                            |
|------------------|----------------------------------------------------------------------------------|
| Feature          | `003-gateway-foundation-and-auth` (Imaginary Friend project `003-imaginary-friend`) |
| Created          | 2025-01-26                                                                       |
| Phase            | 4 — Plan (post Spec / Research / Intent / Outline / Reviewer-gate pass)          |
| Prerequisites    | spec.md, research.md, intent.md, outline.md, review-gates.yaml (all approved)    |
| Touch zone       | `apps/gateway/**` + root `package.json` (one field) + `docs/runbooks/secrets.md` |
| Slice count      | 6 (S1 → S2 → S3 → {S4 ∥ S5} → S6)                                                 |
| Planned commits  | 6 (Conventional Commits, one per slice)                                          |
| Contracts        | `contracts/session-api.yaml` (OpenAPI 3.1 — already written)                     |

This plan converts `outline.md` slices into a file-level tactical script. Each
slice section is a self-contained recipe (files, deps, tests, validation,
commit). Reviewer-mandated remediations **SR-001**, **SR-002**, **SR-003** and
scaffold gaps **F-G-01**, **F-G-02**, **F-G-03**, **F-G-11** are baked into
slice 1/2. The fenced `task_graph` block at the foot of this document is the
machine-readable handoff to `crispy-implement`.

---

## 1. Technical Context

All versions are taken from `architecture.md` §3 (locked tech-stack rows). The
implementer **must not** upgrade a major version without an architecture
amendment.

| Concern               | Choice                                            | Source                |
|-----------------------|---------------------------------------------------|-----------------------|
| Runtime               | Node.js 22 LTS                                    | architecture §3       |
| HTTP framework        | Fastify ^5                                        | architecture §3       |
| Logger                | pino ^10                                          | architecture §3       |
| Validator             | zod ^4.4.3                                        | architecture §3       |
| SQLite driver         | better-sqlite3 ^12.9.0 (WAL, `auto_vacuum=INCREMENTAL`) | architecture §3 / §6.2 |
| Test runner           | vitest ^4.1.5                                     | architecture §3       |
| HTTP test client      | supertest ^7.2.2                                  | research §3           |
| Build                 | tsup ^8.5.1                                       | architecture §3       |
| TypeScript            | 5.6.3 (strict)                                    | architecture §3       |
| Monorepo / pkg-mgr    | pnpm + Turborepo 2.9.12                           | architecture §3       |
| Request-id            | uuid ^11 (UUID v7, `Fastify({ genReqId })`)       | intent CC-3           |
| SSE                   | fastify-sse-v2 (register only in S6)              | architecture §3       |
| Rate-limit            | @fastify/rate-limit (S5)                          | architecture §3       |
| Shared types          | `imaginary-friend-shared-types` (workspace:*)     | architecture §3       |

Process / quality gates (already on the repo at branch `main`):
- `pnpm --filter imaginary-friend-gateway typecheck`
- `pnpm --filter imaginary-friend-gateway test`
- `pnpm --filter imaginary-friend-gateway build`
- `pnpm turbo run test --filter=imaginary-friend-gateway` (root, after F-G-03 lands)

---

## 2. Source Code Structure (target end state, post-S6)

```
imaginary-friend/                                  # repo root
├── package.json                                   # MODIFY in S1: + "packageManager" (F-G-03)
├── apps/
│   └── gateway/
│       ├── package.json                           # MODIFY in S1: + uuid, + shared-types, + @types/better-sqlite3 (F-G-01/02/11)
│       ├── tsconfig.json                          # (untouched after scaffold)
│       ├── tsup.config.ts                         # (untouched after scaffold)
│       ├── vitest.config.ts                       # (untouched after scaffold)
│       ├── .env.example                           # CREATE S1; AMEND S4 (TOKEN_HMAC_SECRET_PREV) / S5 (RATE_LIMIT_*)
│       ├── src/
│       │   ├── index.ts                           # REWRITE S1; AMEND S6 (CC-8 boot-log fields)
│       │   ├── server.ts                          # CREATE S1; AMEND S2 (audit-log), S3 (auth+session), S5 (rate-limit), S6 (sse + health/deep)
│       │   ├── config.ts                          # CREATE S1; AMEND S4 (PREV secret), S5 (rate-limit env)
│       │   ├── plugins/
│       │   │   ├── observability.ts               # CREATE S1; AMEND S2 (latency-histogram wire)
│       │   │   ├── request-id.ts                  # CREATE S1
│       │   │   ├── audit-log.ts                   # CREATE S2; AMEND S5 (composite index `audit_session_id_idx`)
│       │   │   ├── sse.ts                         # CREATE S6
│       │   │   ├── rate-limit.ts                  # CREATE S5
│       │   │   └── auth.ts                        # CREATE S3; AMEND S4 (ephemeral verifier+nonce), AMEND S5 (voidEphemeral body)
│       │   ├── routes/
│       │   │   ├── health.ts                      # CREATE S1 (/health cheap); AMEND S6 (/health/deep)
│       │   │   └── session.ts                     # CREATE S3 (POST /v1/session/start); AMEND S4 (POST /v1/session/refresh); AMEND S5 (X-Session-Id header wire)
│       │   ├── schemas/
│       │   │   ├── config.ts                      # CREATE S1
│       │   │   ├── audit-row.ts                   # CREATE S2 (zod; SR-001 enums)
│       │   │   ├── latency-markers.ts             # CREATE S2 (LatencyMarkers shape)
│       │   │   └── session-envelope.ts            # CREATE S3 (shared-types re-export wrapper)
│       │   └── lib/
│       │       ├── ephemeral-token.ts             # CREATE S3 (HMAC-SHA256, base64url)
│       │       ├── nonce-filter.ts                # CREATE S3 (bloom-ish in-memory set; LRU cap)
│       │       ├── token-hash.ts                  # CREATE S3 (SHA-256 → hex for bearer_hash, key_class='bearer_daily'|'bearer_30d')
│       │       ├── latency-histogram.ts           # CREATE S2 (in-memory p50/p95/p99 ring)
│       │       └── retention.ts                   # CREATE S2 (audit-row pruning script, default 30d per spec; uses `db.pragma('incremental_vacuum')`)
│       └── tests/
│           ├── ap-12.test.ts                      # CREATE S1 (banned-string scan for SSE/Whisper/openai-rt)
│           ├── no-transcript-bytes-in-logs.test.ts # CREATE S1 (SR-002 — pino call-arg scan)
│           ├── dep-allowlist.test.ts              # CREATE S1 (SR-003 — broad analytics deny list)
│           ├── boot-log.test.ts                   # CREATE S1; AMEND S6 (full 11-field CC-8 form)
│           ├── health-cheap.test.ts               # CREATE S1
│           ├── health-cheap-no-ratelimit.test.ts  # CREATE S1 (F-9 — 100 rapid /health → 0 × 429; proves per-route rateLimit:false)
│           ├── audit-log-plugin.test.ts           # CREATE S2 (kind+key_class enums, retention, WAL)
│           ├── latency-histogram.test.ts          # CREATE S2
│           ├── audit-retention.test.ts            # CREATE S2 (F-4 — 30d cutoff, investigation_hold preserved, incremental_vacuum)
│           ├── audit-write-failure-best-effort.test.ts # CREATE S2 (F-5 — DB-failure → 200, counter increments, pino.error)
│           ├── latency-log-line.test.ts           # CREATE S2 (F-6 — 4 markers present, absent emitted as null)
│           ├── ephemeral-token.test.ts            # CREATE S3 (sign+verify pure-function unit)
│           ├── nonce-filter.test.ts               # CREATE S3
│           ├── token-hash.test.ts                 # CREATE S3
│           ├── session-start.test.ts              # CREATE S3 (supertest happy + 401 + audit row + refusal_source)
│           ├── session-refresh.test.ts            # CREATE S4 (supertest happy + 401 stale + dual-secret window)
│           ├── replay-protection.test.ts          # CREATE S4 (nonce reuse → 401 + audit row)
│           ├── rotation.test.ts                   # CREATE S4 (token signed with PREV verifies; signed with neither fails)
│           ├── rate-limit-per-session.test.ts     # CREATE S5 (60/min, 200/hour)
│           ├── rate-limit-cumulative.test.ts      # CREATE S5 (1000/session via audit COUNT)
│           ├── rate-limit-per-bearer.test.ts      # CREATE S5 (500/day, 5000/30d)
│           ├── rate-limit-bearer-30d.test.ts      # CREATE S5 (F-2 — 5001st req in 30d → 429, key_class=bearer_30d; vitest fake timers)
│           ├── rate-limit-env-override.test.ts    # CREATE S5 (F-3 — RATE_LIMIT_BEARER_* envs override defaults; spec NFR-9)
│           ├── refusal-reason-source.test.ts      # CREATE S5 (F-1 / CC-7 — TS-AST scan; `refusal_reason` literals only)
│           ├── rate-limit-per-ip.test.ts          # CREATE S5 (30/min)
│           ├── rate-limit-headers.test.ts         # CREATE S5 (RateLimitError envelope, retry_after_seconds, X-Session-Id echo)
│           ├── refusal-source-coverage.test.ts    # CREATE S3; AMEND S5 (full enum)
│           ├── health-deep.test.ts                # CREATE S6
│           ├── boot-log-production-mismatch.test.ts # CREATE S6 (F-7 — NODE_ENV=production + bad FLY_APP_NAME → warn line key=production_environment_mismatch; spec NFR-4)
│           ├── sse-smoke.test.ts                  # CREATE S6
│           └── acceptance.test.ts                 # CREATE S6 (final spec.md success-criteria walk)
└── docs/
    └── runbooks/
        └── secrets.md                              # CREATE S4 (rotation + dual-secret window)

crispy-docs/projects/003-imaginary-friend/features/003-gateway-foundation-and-auth/
└── contracts/
    └── session-api.yaml                            # ALREADY WRITTEN (OpenAPI 3.1)
```

---

## 3. Frozen Interface Seams

These shapes are **frozen at the slice they appear in**. Later slices may
*extend* (add new exports / fill stub bodies) but **must not** change names,
parameter lists, or return types.

### 3.1 `apps/gateway/src/plugins/auth.ts` (frozen at S3 close)

```ts
// S3 — public surface, frozen
declare module 'fastify' {
  interface FastifyInstance {
    auth: {
      bearerOk(req: FastifyRequest): boolean;            // S3
      voidEphemeral(session_id: string): void;            // S3 stub → S5 fills body
    };
  }
  interface FastifyRequest {
    kidsafe?: { session_id: string; nonce: string };     // S4 sets on /v1/session/refresh
  }
}

// S3 onRequest handler covers /v1/session/start (bearer-only)
// S4 onRequest handler covers /v1/session/refresh (ephemeral HMAC + nonce)
// S5 fills voidEphemeral(session_id): pushes nonce into nonce-filter (LRU ~10k)
```

S4 ↔ S5 conflict surface: both edit `auth.ts` but in **disjoint sections**
(S4 adds the refresh `onRequest`; S5 fills the `voidEphemeral` body S3 left
stubbed). `crispy-implement` line-range-aware conflict detection (or manual
serialisation S4 → S5 on this single file) keeps the parallel claim safe.

### 3.2 `apps/gateway/src/plugins/audit-log.ts` (frozen at S2 close)

```ts
// S2 — frozen
declare module 'fastify' {
  interface FastifyInstance {
    audit: {
      record(row: AuditRow): void;                       // sync; uses prepared stmt
      countSessionEvents(session_id: string, sinceMs?: number): number;  // used by S5
    };
  }
}
```

S5 amendment: adds `CREATE INDEX IF NOT EXISTS audit_session_id_idx ON audit(session_id, ts_received)` (additive DDL only — no row-shape change).

### 3.3 `apps/gateway/src/lib/latency-histogram.ts` (frozen at S2)

```ts
export interface LatencyHistogram {
  observe(metric: 'session_start_ms' | 'session_refresh_ms', valueMs: number): void;
  snapshot(): { p50: number; p95: number; p99: number; n: number };
}
```

### 3.4 `apps/gateway/src/lib/nonce-filter.ts` (frozen at S3)

```ts
export interface NonceFilter {
  add(nonce: string): void;                              // S5 voidEphemeral uses this
  seen(nonce: string): boolean;
}
export function createNonceFilter(capacity?: number): NonceFilter;
```

---

## 4. Implementation Phases

> **Convention.** Each phase = exactly one slice = exactly one commit. Inside a
> slice the order is: deps → schemas/lib → plugins → routes → wire in
> `server.ts` → tests. Tests should be written test-first per task (the L3
> behaviour-ordered rule in `tasks.md`); the validation commands at the foot
> of each slice run the whole gateway package after the slice closes.

### S1 — Bootstrap + observability + AP-12 + reviewer gates

**Goal.** Production-shape Fastify app boots, logs structured JSON with UUID v7
request IDs, serves `/health` (cheap), and the three reviewer-mandated CI gates
(AP-12, no-transcript-bytes, dep-allowlist) are green. Scaffold gaps
F-G-01/02/03/11 are closed.

**External deps to install (S1 only).**

```powershell
pnpm --filter imaginary-friend-gateway add uuid@^11
pnpm --filter imaginary-friend-gateway add -D `
    @types/better-sqlite3@^7.6 `
    js-yaml@^4 `
    @types/js-yaml@^4
# Manual edits (no pnpm command):
#   - apps/gateway/package.json : "imaginary-friend-shared-types": "workspace:*"  (F-G-01)
#   - imaginary-friend/package.json : "packageManager": "pnpm@<paste from `pnpm --version`>"  (F-G-03)
```

**Files.**

| Path                                                 | Action  | Purpose                                                                    |
|------------------------------------------------------|---------|----------------------------------------------------------------------------|
| `imaginary-friend/package.json`                      | Modify  | F-G-03: add `"packageManager": "pnpm@<x.y.z>"` (read at impl time)         |
| `apps/gateway/package.json`                          | Modify  | F-G-01: + `imaginary-friend-shared-types: workspace:*`; F-G-02: + `@types/better-sqlite3`; F-G-11: + `uuid` |
| `apps/gateway/.env.example`                          | Create  | Documents `NODE_ENV`, `PORT`, `LOG_LEVEL`, `OPENAI_API_KEY`, `GATEWAY_BEARER`, `GATEWAY_TOKEN_HMAC_SECRET`, `OPS_BEARER`, `AUDIT_DB_PATH` |
| `apps/gateway/src/schemas/config.ts`                 | Create  | zod schema parsing `process.env` → typed `AppConfig`                       |
| `apps/gateway/src/config.ts`                         | Create  | `loadConfig()` returns parsed config; throws zod error on missing keys     |
| `apps/gateway/src/plugins/request-id.ts`             | Create  | fastify-plugin wrapping `() => uuidv7()` registration                      |
| `apps/gateway/src/plugins/observability.ts`          | Create  | pino transport + redact list (`req.headers.authorization`, `body.audio_b64`, `body.transcript`, `body.frame_b64`) |
| `apps/gateway/src/routes/health.ts`                  | Create  | `GET /health` returns `{ status: "ok", build_id, started_at }`             |
| `apps/gateway/src/server.ts`                         | Create  | `buildServer(config) → FastifyInstance` registers observability → request-id → routes (health only in S1) |
| `apps/gateway/src/index.ts`                          | Rewrite | SR-007: dev-only `await import('dotenv/config')` + emit `"loaded .env (dev only)"`; call `buildServer(loadConfig()).listen({ port })` |
| `apps/gateway/tests/ap-12.test.ts`                   | Create  | Scans `apps/gateway/src/**/*.ts` for banned literals (`fastify-sse-v2 import elsewhere`, `'openai/realtime'`, `whisper`, `gpt-4o-realtime`) |
| `apps/gateway/tests/no-transcript-bytes-in-logs.test.ts` | Create | **SR-002** — AST-scans pino call args in `src/**/*.ts` for `audio_b64`, `transcript`, `frame_b64`; fails if any are passed in a log object literal |
| `apps/gateway/tests/dep-allowlist.test.ts`           | Create  | **SR-003** — loads `apps/gateway/package.json`, fails if any of: `mixpanel`, `amplitude`, `@amplitude/*`, `@segment/*`, `firebase-analytics`, `posthog-node`, `posthog-js`, `heap-api`, `@sentry/*` |
| `apps/gateway/tests/boot-log.test.ts`                | Create  | Boots via `buildServer`, asserts pino captures `build_id`, `node_version`, `fastify_version` (subset — full 11-field form in S6) |
| `apps/gateway/tests/health-cheap.test.ts`            | Create  | supertest GET `/health` → 200, body matches schema, no DB read happens (mocked sqlite throws if touched) |
| `apps/gateway/tests/health-cheap-no-ratelimit.test.ts` | Create  | **F-9** — issues 100 rapid `GET /health` calls and asserts **zero** receive 429. Proves the per-route `{ config: { rateLimit: false } }` override is applied (validates US-5 AS-1 / NFR-1 — `/health` is rate-limit-exempt). Test boots `buildServer` after S5 lands, but the test file itself ships in S1 as a placeholder that becomes meaningful once the rate-limit plugin is wired. |

**Test plan.**

- `ap-12.test.ts` — `it('forbids realtime/whisper imports in src/**', …)`.
- `no-transcript-bytes-in-logs.test.ts` — parses each `pino`/`req.log.*` call expression, fails if any arg-object property key ∈ {`audio_b64`,`transcript`,`frame_b64`}.
- `dep-allowlist.test.ts` — `it('package.json deps and devDeps reject analytics packages', …)` with explicit banned list array.
- `boot-log.test.ts` — captures pino with `pino-test`'s sink, asserts subset fields present.
- `health-cheap.test.ts` — supertest, asserts no SQLite handle is opened.
- `health-cheap-no-ratelimit.test.ts` — boots `buildServer`, fires 100 sequential `GET /health` requests, asserts `every(r => r.statusCode === 200)` and `every(r => !r.headers['retry-after'])`. **F-9 — proves per-route `rateLimit:false` override.**

**Validation.**

```powershell
pnpm --filter imaginary-friend-gateway typecheck
pnpm --filter imaginary-friend-gateway test
pnpm --filter imaginary-friend-gateway build
```

**Commit.**

```
feat(gateway): scaffold buildServer, /health (cheap), pino+UUID-v7 reqId, AP-12 + no-transcript CI gates

Closes F-G-01/02/03/11. Lands SR-002 + SR-003 reviewer gates. Implements
US-1 (boot+health), US-7 (AP-12), US-9 (dep allowlist baseline).

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
```

---

### S2 — Audit log plugin + latency histogram

**Goal.** Every request that completes (success or refusal) writes one
audit-log row via a global `onResponse` hook. Row shape conforms to
architecture §6.2 + SR-001. p50/p95/p99 latency markers are available via the
in-memory histogram (snapshot returned by `/health/deep` in S6).

**External deps to install.** None.

**Files.**

| Path                                                 | Action  | Purpose                                                                 |
|------------------------------------------------------|---------|-------------------------------------------------------------------------|
| `apps/gateway/src/schemas/audit-row.ts`              | Create  | **SR-001** — zod schema with **all §6.2 columns** explicitly: `request_id` (string), `session_id` (string, nullable), `ts_received` (ISO-8601 string), `model_id` (string?, optional), `input_moderation` (string?, optional), `output_moderation` (string?, optional), `refusal_reason` (string?, optional — values from `RefusalReason` enum), `latency_ms` (number?, optional), `error` (string?, optional), `investigation_hold` (number, default 0); **plus the SR-001 extensions** — `kind: z.enum(['session_start','session_start_unauthorized','session_refreshed','ephemeral_replay_rejected','rate_limit_breach','request_completed','request_error'])` and `key_class: z.enum(['session_id','bearer_daily','bearer_30d','ip']).optional()` (set only on `rate_limit_breach` rows). Asserted against by P1 acceptance scenarios US-1 AS-2/AS-4 and US-2 AS-1/AS-2 |
| `apps/gateway/src/schemas/latency-markers.ts`        | Create  | shared LatencyMarkers shape (matches `contracts/session-api.yaml`)      |
| `apps/gateway/src/lib/latency-histogram.ts`          | Create  | Ring buffer per metric, `snapshot()` returns p50/p95/p99/n              |
| `apps/gateway/src/lib/retention.ts`                  | Create  | `pruneOlderThan(db, days)`; **default 30** (spec is authoritative — §[US-3] AS-1, NFR audit retention). Respects `investigation_hold=1`: those rows are preserved regardless of age. Logs the deletion count via `pino.info`. Then runs `db.pragma('incremental_vacuum')` to reclaim freed pages (**NOTE for code-style:** `better-sqlite3` exposes pragmas via `db.pragma(name)` — there is NO `db.incremental_vacuum()` method; calling that will throw). |
| `apps/gateway/src/plugins/audit-log.ts`              | Create  | better-sqlite3 (`journal_mode=WAL`, `auto_vacuum=INCREMENTAL` set **before** first CREATE TABLE), prepared insert, decorator `audit.record/countSessionEvents`, global `onResponse` hook. **Best-effort write semantics (spec NFR-5 / [US-3] AS-2):** the prepared-insert call is wrapped in `try/catch`; on failure the request still returns its real response, an `audit_write_failures_total` counter increments, and `app.log.error({ err, kind: 'audit_write_failed' }, 'audit row dropped')` is emitted — the failure MUST NOT propagate to the client. |
| `apps/gateway/src/plugins/observability.ts`          | Modify  | Wire `app.decorate('latency', createLatencyHistogram())`               |
| `apps/gateway/src/server.ts`                         | Modify  | Insert `app.register(auditLog)` between `request-id` and routes        |
| `apps/gateway/tests/audit-log-plugin.test.ts`        | Create  | Asserts: kind+key_class enum values from SR-001 ✓; WAL mode is set ✓; `auto_vacuum=INCREMENTAL` ✓; `onResponse` writes a row for `/health` ✓; `pruneOlderThan(db, 30)` deletes rows ✓ |
| `apps/gateway/tests/latency-histogram.test.ts`       | Create  | Asserts: empty snapshot returns `{n:0}`; after 1000 observations, p99 ≥ p95 ≥ p50; metric isolation |
| `apps/gateway/tests/audit-retention.test.ts`         | Create  | **F-4** — seeds rows aged 31d, 30d-exactly, 29d, and `investigation_hold=1` aged 100d; runs `pruneOlderThan(db, 30)`; asserts (a) all rows > 30d with `investigation_hold=0` are deleted, (b) the `investigation_hold=1` row is preserved, (c) the deletion count is logged via `pino.info({ kind: 'audit_retention', deleted: N }, 'audit retention pass')`, (d) DB file size before > size after (proves `db.pragma('incremental_vacuum')` reclaimed pages — use `fs.statSync(path).size` before and after). |
| `apps/gateway/tests/audit-write-failure-best-effort.test.ts` | Create  | **F-5** — boots `buildServer`, closes the audit-DB handle mid-flight (or stubs the prepared `insert` to `throw`), fires a `GET /health` request; asserts (a) response status 200, (b) `audit_write_failures_total` counter incremented by 1, (c) `pino.error({ kind: 'audit_write_failed', err }, …)` line emitted. NFR-5 acceptance. |
| `apps/gateway/tests/latency-log-line.test.ts`        | Create  | **F-6** — captures the `request.completed` pino line emitted by the global `onResponse`/observability hook; asserts the JSON object has all four keys present (`stt_ms`, `llm_ttft_ms`, `tts_first_audio_ms`, `end_to_end_ms`); markers with no recorded value (S1–S6 only ever records `end_to_end_ms`) are serialized as JSON `null` (spec NFR-6), NOT omitted via `?` chaining. Uses `pino-test` sink. |

**Test plan.**

- `audit-log-plugin.test.ts`: in-memory `':memory:'` db; verify schema (`PRAGMA journal_mode`, `PRAGMA auto_vacuum`, `kind` constraint catches invalid enum).
- `latency-histogram.test.ts`: pure-function unit tests; no Fastify.
- `audit-retention.test.ts`: seeds rows directly via prepared insert with fake `ts_received` (vitest fake timers or explicit values); uses a **file-backed** SQLite at `var/test-retention-${random}.sqlite` so `fs.statSync` can compare bytes pre/post `incremental_vacuum`.
- `audit-write-failure-best-effort.test.ts`: integration via supertest; forces failure by either (a) `db.close()` after server boot, or (b) `vi.spyOn(audit, 'record').mockImplementation(() => { throw … })`. Asserts no error propagates to the wire.
- `latency-log-line.test.ts`: integration via supertest + `pino-test` sink; fires a successful request, finds the `msg === 'request.completed'` line, asserts shape.

**Validation.**

```powershell
pnpm --filter imaginary-friend-gateway typecheck
pnpm --filter imaginary-friend-gateway test
pnpm --filter imaginary-friend-gateway build
```

**Commit.**

```
feat(gateway): audit-log plugin (better-sqlite3 WAL + retention) + latency histogram

Implements FR-4, FR-5 (retention 30d per spec), SR-001 audit-row schema. Adds the
`audit.record` / `audit.countSessionEvents` decorators used by S5. Best-effort
write semantics (NFR-5) and latency-line shape (NFR-6) are exercised by
T-S2-10..T-S2-12.

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
```

---

### S3 — Bearer auth + HMAC + nonce filter + POST /v1/session/start

**Goal.** First protected endpoint. Bearer auth verifies the long-lived gateway
bearer; happy path issues an ephemeral session token (HMAC-SHA256 over
`session_id|nonce|exp`, base64url-encoded, ~120s TTL) and returns a
`SessionEnvelope`. Refusals return 401 with the **wire body** `{ error: "auth_invalid" }`
(gateway-local `error` field per CC-7, NOT `RefusalReason`) and write an audit
row with the audit-only `refusal_source='gateway_bearer'` column.

**External deps to install.** None (uuid + shared-types from S1).

**Files.**

| Path                                                 | Action  | Purpose                                                              |
|------------------------------------------------------|---------|----------------------------------------------------------------------|
| `apps/gateway/src/lib/ephemeral-token.ts`            | Create  | `sign(payload, secret)`, `verify(token, secret[, prevSecret])` — base64url, constant-time compare |
| `apps/gateway/src/lib/nonce-filter.ts`               | Create  | `createNonceFilter(capacity = 10_000)` LRU set; `add`/`seen`         |
| `apps/gateway/src/lib/token-hash.ts`                 | Create  | SHA-256 of bearer → 16-byte hex; consumers tag `key_class`           |
| `apps/gateway/src/schemas/session-envelope.ts`       | Create  | Re-export / wrap shared-types `SessionEnvelope`; ensures contract drift fails typecheck |
| `apps/gateway/src/plugins/auth.ts`                   | Create  | Frozen seam §3.1 — decorator with `bearerOk` + stub `voidEphemeral`; `onRequest` handler attached to `/v1/session/start` only (bearer-only) |
| `apps/gateway/src/routes/session.ts`                 | Create  | `POST /v1/session/start` handler: zod-parse body, issue token via `ephemeral-token.sign`, write audit row `kind='session_start'`, return SessionEnvelope |
| `apps/gateway/src/server.ts`                         | Modify  | Register `auth` plugin (after rate-limit position-stub — actual plugin lands in S5), register session route |
| `apps/gateway/tests/ephemeral-token.test.ts`         | Create  | Pure-function: sign→verify round trip; wrong secret → false; tampered payload → false; expired → false |
| `apps/gateway/tests/nonce-filter.test.ts`            | Create  | LRU eviction at capacity; `seen` returns true after `add`; concurrent reads OK |
| `apps/gateway/tests/token-hash.test.ts`              | Create  | Deterministic; different bearers → different hashes; hex length     |
| `apps/gateway/tests/session-start.test.ts`           | Create  | supertest: happy path → 200, body matches SessionEnvelope, audit row exists with `kind='session_start'`, `refusal_source` null; missing/invalid bearer → 401, **wire body** `{ error: 'auth_invalid' }` (matches `AuthInvalidError` per amended CC-7 — gateway-local `error` field, not `RefusalReason`), audit row written with `kind='session_start_unauthorized'` + audit-only `refusal_source='gateway_bearer'` |
| `apps/gateway/tests/refusal-source-coverage.test.ts` | Create  | Maps every 401/403 path in S3 to its **audit-row `refusal_source`** column value (audit-only enum: `gateway_bearer`, `ephemeral_replay`, `rate_limit`) — distinct from the wire body, which uses the `error` field on 401 and `refusal_reason` on 429. Extends in S5 to add the 429/rate-limit path. |

**Test plan.**

- Unit (3 lib files) first → then plugin → then route. Each lib has an isolated test file before being wired into auth/session.
- `session-start.test.ts` exercises both branches (200 + 401) and asserts audit-row enum values from SR-001.

**Validation.**

```powershell
pnpm --filter imaginary-friend-gateway typecheck
pnpm --filter imaginary-friend-gateway test
pnpm --filter imaginary-friend-gateway build
```

**Commit.**

```
feat(gateway): bearer auth + HMAC + nonce bloom filter + POST /v1/session/start

Freezes the auth-plugin seam (bearerOk + voidEphemeral stub) for S4/S5 to
extend. Implements US-2 happy path + US-3 refusal path; first row with
kind='session_start' lands in audit. Closes part of FR-2.

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
```

---

### S4 — POST /v1/session/refresh + dual-secret rotation + replay protection + runbook

**Goal.** Ephemeral-token-protected refresh endpoint. Replay-detected nonces
return 401 with **wire body** `{ error: "auth_replay" }` (gateway-local enum
per amended CC-7) and write an audit row with the audit-only
`refusal_source='ephemeral_replay'` column. Dual-secret window
(`GATEWAY_TOKEN_HMAC_SECRET_PREV`) lets tokens signed with the previous secret
still verify during rotation. Operator runbook documents the rotation
procedure.

**Parallelizable with:** S5. Both touch `plugins/auth.ts` in disjoint sections
and `routes/session.ts` (S5 only adds `X-Session-Id` response header wire) —
see §6 Parallel Opportunities for the conflict caveat.

**External deps to install.** None.

**Files.**

| Path                                                 | Action  | Purpose                                                              |
|------------------------------------------------------|---------|----------------------------------------------------------------------|
| `apps/gateway/.env.example`                          | Modify  | Add `GATEWAY_TOKEN_HMAC_SECRET_PREV` (optional)                      |
| `apps/gateway/src/schemas/config.ts`                 | Modify  | Add optional `GATEWAY_TOKEN_HMAC_SECRET_PREV: z.string().optional()` |
| `apps/gateway/src/plugins/auth.ts`                   | Modify  | Add `onRequest` for `/v1/session/refresh`: verify with current secret then PREV; on replay → 401 + audit row; set `req.kidsafe = { session_id, nonce }` |
| `apps/gateway/src/routes/session.ts`                 | Modify  | Add `POST /v1/session/refresh` handler: rotate nonce, issue new token, write `kind='session_refreshed'` audit row |
| `docs/runbooks/secrets.md`                           | Create  | Step-by-step rotation: set PREV → roll CURRENT → wait `T_max_session_ttl` → unset PREV; security caveats |
| `apps/gateway/tests/session-refresh.test.ts`         | Create  | Happy path → 200, new envelope; expired token → 401; missing token → 401 |
| `apps/gateway/tests/replay-protection.test.ts`       | Create  | Two refreshes with the same nonce → second yields 401 with **wire body** `{ error: 'auth_replay' }` (gateway-local) + audit row `kind='ephemeral_replay_rejected'`, audit-only `refusal_source='ephemeral_replay'` |
| `apps/gateway/tests/rotation.test.ts`                | Create  | Token signed with PREV verifies; signed with neither fails; current-only mode (no PREV) still works |

**Test plan.**

- All three new test files use supertest with `buildServer({...config, GATEWAY_TOKEN_HMAC_SECRET_PREV: …})` variants.
- `replay-protection.test.ts` asserts (a) the wire body uses the gateway-local `error: "auth_replay"` (per amended CC-7 — `error` is NOT a `RefusalReason` value) and (b) the audit-row `kind` is `'ephemeral_replay_rejected'` from SR-001 + the audit-only `refusal_source` column is `'ephemeral_replay'`.

**Validation.**

```powershell
pnpm --filter imaginary-friend-gateway typecheck
pnpm --filter imaginary-friend-gateway test
pnpm --filter imaginary-friend-gateway build
```

**Commit.**

```
feat(gateway): POST /v1/session/refresh + dual-secret rotation + replay protection + secrets runbook

Implements FR-2 (refresh), FR-12 (rotation runbook), FR-3 (replay 401 path).
Lands US-4 (refresh), US-6 (nonce reuse), US-8 (dual-secret window).

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
```

---

### S5 — @fastify/rate-limit + 429 contract + voidEphemeral + X-Session-Id

**Goal.** Multi-axis rate limiting enforced (`session_id`, `bearer_hash`,
`ip`). 429s return the `RateLimitError` envelope with `retry_after_seconds`
and the **mandatory** `X-Session-Id` response header on every limited
response (CC-2). S3-stubbed `voidEphemeral` is filled and consumed in the
refresh path. Cumulative 1000/session limit is enforced via `audit.countSessionEvents`
which uses the new `audit_session_id_idx` composite index.

**Parallelizable with:** S4 (see caveat).

**External deps to install.** None (`@fastify/rate-limit` was added during the
package scaffold; verify via `pnpm --filter imaginary-friend-gateway list @fastify/rate-limit` before starting).

**Files.**

| Path                                                 | Action  | Purpose                                                              |
|------------------------------------------------------|---------|----------------------------------------------------------------------|
| `apps/gateway/.env.example`                          | Modify  | Add `RATE_LIMIT_SESSION_PER_MIN=60`, `RATE_LIMIT_SESSION_PER_HOUR=200`, `RATE_LIMIT_SESSION_CUMULATIVE=1000`, `RATE_LIMIT_BEARER_DAILY=500`, `RATE_LIMIT_BEARER_30D=5000`, `RATE_LIMIT_IP_PER_MIN=30` |
| `apps/gateway/src/schemas/config.ts`                 | Modify  | Add the six `RATE_LIMIT_*` env vars (number, defaults match above)   |
| `apps/gateway/src/plugins/rate-limit.ts`             | Create  | Wraps `@fastify/rate-limit` with **multi-`keyGenerator`** strategy: one limiter per axis (session, bearer, ip) sharing same in-memory store; 1000/session cumulative checked via `app.audit.countSessionEvents(session_id, sinceMs=null)` and `kind != 'session_start_unauthorized'`; on breach emit `RateLimitError` envelope + `Retry-After` header + audit row `kind='rate_limit_breach'`, `key_class` ∈ {`session_id`,`bearer_daily`,`bearer_30d`,`ip`} |
| `apps/gateway/src/plugins/audit-log.ts`              | Modify  | Add `CREATE INDEX IF NOT EXISTS audit_session_id_idx ON audit(session_id, ts_received)` (additive DDL only — runs in same `init` block, idempotent) |
| `apps/gateway/src/plugins/auth.ts`                   | Modify  | Replace S3 `voidEphemeral` stub with body: `nonceFilter.add(deriveNonceForSession(session_id))`; **disjoint section** from S4's refresh handler edit |
| `apps/gateway/src/routes/session.ts`                 | Modify  | Set `X-Session-Id` response header on every response from `/v1/session/*` (CC-2) |
| `apps/gateway/src/server.ts`                         | Modify  | Register `rateLimit` between `audit-log` and `auth` (CC-1)           |
| `apps/gateway/tests/rate-limit-per-session.test.ts`  | Create  | 61st request in 60s → 429; envelope matches `RateLimitError`; `X-Session-Id` echoed |
| `apps/gateway/tests/rate-limit-cumulative.test.ts`   | Create  | 1001st request (across the session, irrespective of clock) → 429; uses `audit.countSessionEvents` query path |
| `apps/gateway/tests/rate-limit-per-bearer.test.ts`   | Create  | 501st request/day from same bearer → 429 with `key_class='bearer_daily'` |
| `apps/gateway/tests/rate-limit-bearer-30d.test.ts`   | Create  | **F-2** — fires 5001 requests across a 30-day window using `vi.useFakeTimers()` + `vi.advanceTimersByTime`; the 5001st request → 429 with audit row `kind='rate_limit_breach'`, `key_class='bearer_30d'`. Asserts the 30-day bucket is independent of the daily bucket. |
| `apps/gateway/tests/rate-limit-env-override.test.ts` | Create  | **F-3** — boots `buildServer` with env overrides `RATE_LIMIT_BEARER_DAILY=100` and `RATE_LIMIT_BEARER_30D=1000`; asserts the 101st req/day → 429 AND the 1001st req/30d → 429 (the lower caps are honored, defaults 500/5000 are NOT used). Spec US-2 AS-5 / NFR-9. |
| `apps/gateway/tests/rate-limit-per-ip.test.ts`       | Create  | 31st request/min from same IP → 429 with `key_class='ip'`            |
| `apps/gateway/tests/rate-limit-headers.test.ts`      | Create  | 429 includes `retry_after_seconds` field AND `Retry-After` HTTP header; `X-Session-Id` present on every response |
| `apps/gateway/tests/refusal-source-coverage.test.ts` | Modify  | Extend to assert the 429 audit-row column `refusal_source='rate_limit'` (audit-only enum). Wire body for 429 already uses `refusal_reason: RefusalReason.rate_limit` (verified by `rate-limit-headers.test.ts`). |
| `apps/gateway/tests/refusal-reason-source.test.ts`   | Create  | **F-1 / CC-7** — TypeScript compiler-API source-scan over `apps/gateway/src/**/*.ts`. Loads the `RefusalReason.options` array from `imaginary-friend-shared-types` and fails if any **string literal** matching one of those options (`rate_limit`, the 8 other enum members) appears inside a route handler / plugin / lib file **except** in import-specifier nodes or when re-exporting. Scope is `refusal_reason` strings ONLY; the gateway-local `error` field literals (`auth_invalid`, `auth_replay`) are deliberately allowed (per amended CC-7). |

**Test plan.**

- Each axis has its own test file driving `buildServer({…, RATE_LIMIT_*: small numbers})` so tests run in seconds.
- `rate-limit-cumulative.test.ts` seeds the in-memory audit DB with 1000 prior rows and asserts the 1001st request is refused.
- `rate-limit-headers.test.ts` is the contract-conformance gate (matches `contracts/session-api.yaml` 429 schema).

**Validation.**

```powershell
pnpm --filter imaginary-friend-gateway typecheck
pnpm --filter imaginary-friend-gateway test
pnpm --filter imaginary-friend-gateway build
```

**Commit.**

```
feat(gateway): @fastify/rate-limit + 429 contract + voidEphemeral + X-Session-Id header wire

Implements FR-6, FR-7 (multi-axis rate limit), FR-3 (429 envelope), CC-2
(X-Session-Id). Fills S3's voidEphemeral stub. Adds audit_session_id_idx
composite index for cumulative-count fast path.

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
```

---

### S6 — /health/deep + SSE smoke + posture marker + acceptance

**Goal.** Operations-grade deep health check (reads SQLite + reports latency
snapshot), SSE register-only smoke test (proves wiring without doing realtime),
the full 11-field CC-8 boot log including the
`bearer_extractability_posture: "supervised_demo_only"` marker, and an
end-to-end acceptance test that walks every success criterion in `spec.md`.

**External deps to install.** None.

**Files.**

| Path                                                 | Action  | Purpose                                                              |
|------------------------------------------------------|---------|----------------------------------------------------------------------|
| `apps/gateway/src/plugins/sse.ts`                    | Create  | Registers `fastify-sse-v2` (no routes use it yet — proves wiring)    |
| `apps/gateway/src/routes/health.ts`                  | Modify  | Add `GET /health/deep` (ops-bearer protected) returning `HealthDeep` shape (latency snapshot, audit row count, sqlite_status) |
| `apps/gateway/src/index.ts`                          | Modify  | Emit CC-8 boot log with 11 fields: `build_id`, `node_version`, `fastify_version`, `model_ids`, `bearer_extractability_posture: "supervised_demo_only"`, plus `<set>` markers for `gateway_bearer`, `gateway_token_hmac_secret`, `gateway_token_hmac_secret_prev`, `openai_api_key`, `ops_bearer` |
| `apps/gateway/src/server.ts`                         | Modify  | Register `sse` between `auth` and routes; register `/health/deep`    |
| `apps/gateway/tests/health-deep.test.ts`             | Create  | supertest: 401 without ops-bearer; 200 with ops-bearer; body matches `HealthDeep` schema (`p50/p95/p99` numeric, `audit_rows_total` numeric) |
| `apps/gateway/tests/sse-smoke.test.ts`               | Create  | Plugin registers without error; route count unchanged                |
| `apps/gateway/tests/boot-log-production-mismatch.test.ts` | Create  | **F-7** — boots `buildServer` twice: (a) `NODE_ENV=production` + `FLY_APP_NAME=foobar-prod` → expect pino `warn` line with `{ kind: 'production_environment_mismatch', fly_app_name: 'foobar-prod' }`; (b) `NODE_ENV=production` + `FLY_APP_NAME=if-gateway-demo` → expect NO such warn line. Spec NFR-4. |
| `apps/gateway/tests/boot-log.test.ts`                | Modify  | Assert full 11-field form including `bearer_extractability_posture` |
| `apps/gateway/tests/acceptance.test.ts`              | Create  | Walks every spec.md success criterion: SC-1..SC-7 (boot, session start, refresh, rate-limit, refusal, retention, latency) |

**Test plan.**

- `acceptance.test.ts` re-uses fixtures from S1–S5 (clean DB, real bearer, real
  HMAC secret) to prove the gateway is end-to-end usable.
- `boot-log.test.ts` is amended (not recreated) to add the new assertions.

**Validation.**

```powershell
pnpm --filter imaginary-friend-gateway typecheck
pnpm --filter imaginary-friend-gateway test
pnpm --filter imaginary-friend-gateway build
pnpm turbo run test --filter=imaginary-friend-gateway   # root, post F-G-03
```

**Commit.**

```
feat(gateway): /health/deep + SSE smoke + bearer-extractability posture marker + acceptance

Closes US-5, US-10 (latency snapshot), AP-12 final assertion, CC-8 full
form. End-to-end acceptance test walks spec.md SC-1..SC-7. Feature is
ship-ready.

Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
```

---

## 5. Complexity Tracking

| Slice | Files created | Files modified | Tests | Deps to install | Risk             |
|-------|---------------|----------------|-------|-----------------|------------------|
| S1    | 10            | 2              | 6     | 4 (uuid, @types/better-sqlite3, js-yaml, @types/js-yaml) + manual workspace dep | Low — scaffold-shape |
| S2    | 8             | 2              | 5     | 0               | Low              |
| S3    | 6             | 1              | 5     | 0               | Medium — frozen seam |
| S4    | 2             | 4              | 3     | 0               | Medium — dual-secret |
| S5    | 4             | 5              | 9     | 0               | Medium — multi-axis fan-out |
| S6    | 5             | 3              | 4     | 0               | Low              |

---

## 6. Parallel Opportunities

**Slice-pair {S4 ∥ S5}** is the only parallelizable pair (outline.md §Slice
Dependency Graph).

- After S3 closes the auth-plugin seam, S4 and S5 may proceed concurrently.
- **File overlap caveat — `apps/gateway/src/plugins/auth.ts`**:
  - S4 inserts an `onRequest` handler for `/v1/session/refresh` near the existing S3 handler list.
  - S5 fills the body of `voidEphemeral` left stubbed in S3 (a different export, different function body).
  - Edits land in **disjoint sections** of the same file.
  - **Mitigation:** `crispy-implement` must use line-range-aware conflict detection on this single file. If unavailable, **serialise S4 before S5** on `auth.ts`; everything else in S5 can still run concurrently with S4.
- **File overlap caveat — `apps/gateway/src/routes/session.ts`**: S4 adds the refresh handler; S5 adds the `X-Session-Id` response-header wire (a single hook, top of file). Same mitigation.
- All test files in S4 vs S5 are disjoint and can run in parallel without restriction.

---

## 7. Risk Mitigation

| Risk                                                    | Mitigation                                                                                          |
|---------------------------------------------------------|-----------------------------------------------------------------------------------------------------|
| Forgetting `PRAGMA auto_vacuum=INCREMENTAL` ordering    | Set BEFORE the first `CREATE TABLE` in `plugins/audit-log.ts` init block; covered by `audit-log-plugin.test.ts` assertion |
| Pino accidentally logging audio/transcript fields       | SR-002 test `no-transcript-bytes-in-logs.test.ts` is wired into CI from S1; redact list in `observability.ts` |
| Replay-window false negatives                           | LRU capacity ≥ 10× peak-per-T_max_session_ttl (research §6.2); `nonce-filter.test.ts` exercises eviction |
| Secret rotation breaks live sessions                    | Dual-secret window per CC-7; `rotation.test.ts` covers both signing keys; runbook in `docs/runbooks/secrets.md` |
| Cumulative 1000/session count is O(N) scan              | `audit_session_id_idx` composite index added in S5; assert `EXPLAIN QUERY PLAN` shows index use in `audit-log-plugin.test.ts` |
| S4↔S5 line conflict on `plugins/auth.ts`                | See §6 — disjoint sections + line-range detector OR serialise on this file                          |

---

## 8. Rollback Strategy

Each slice = one commit. To roll back a slice, the implementer runs
`git revert <slice-commit-sha>` on the feature branch. Dependent slices must
also be reverted (S2..S6 depend transitively on S1; S5/S6 depend on S3).
SQLite file is dev-only (`AUDIT_DB_PATH=./var/audit.dev.sqlite`) — delete the
file to reset state between local re-runs.

---

## 9. Dependencies Summary

```
S1  (no slice deps)        — installs uuid@^11, @types/better-sqlite3@^7.6, js-yaml@^4, @types/js-yaml@^4
S2  depends_on: [S1]       — no new deps
S3  depends_on: [S2]       — no new deps
S4  depends_on: [S3]       — no new deps   parallelizable_with: [S5]
S5  depends_on: [S3]       — no new deps   parallelizable_with: [S4]
S6  depends_on: [S4, S5]   — no new deps
```

---

## 10. Task Graph (machine-readable)

```yaml
task_graph:
  feature: 003-gateway-foundation-and-auth
  project: 003-imaginary-friend
  slices:
    - id: S1
      title: Bootstrap + observability + AP-12 + reviewer gates
      depends_on: []
      parallelizable_with: []
      commit_message_subject: "feat(gateway): scaffold buildServer, /health (cheap), pino+UUID-v7 reqId, AP-12 + no-transcript CI gates"
    - id: S2
      title: Audit-log plugin + latency histogram
      depends_on: [S1]
      parallelizable_with: []
      commit_message_subject: "feat(gateway): audit-log plugin (better-sqlite3 WAL + retention) + latency histogram"
    - id: S3
      title: Bearer auth + HMAC + nonce filter + POST /v1/session/start
      depends_on: [S2]
      parallelizable_with: []
      commit_message_subject: "feat(gateway): bearer auth + HMAC + nonce bloom filter + POST /v1/session/start"
    - id: S4
      title: POST /v1/session/refresh + dual-secret rotation + replay + runbook
      depends_on: [S3]
      parallelizable_with: [S5]
      commit_message_subject: "feat(gateway): POST /v1/session/refresh + dual-secret rotation + replay protection + secrets runbook"
    - id: S5
      title: rate-limit + 429 contract + voidEphemeral + X-Session-Id
      depends_on: [S3]
      parallelizable_with: [S4]
      commit_message_subject: "feat(gateway): @fastify/rate-limit + 429 contract + voidEphemeral + X-Session-Id header wire"
    - id: S6
      title: /health/deep + SSE smoke + posture marker + acceptance
      depends_on: [S4, S5]
      parallelizable_with: []
      commit_message_subject: "feat(gateway): /health/deep + SSE smoke + bearer-extractability posture marker + acceptance"

  tasks:
    # ---------------- S1 ----------------
    - id: T-S1-01
      slice: S1
      story: US-1
      priority: P1
      parallel: false
      depends_on: []
      title: "Add packageManager field to root package.json (F-G-03)"
      files: ["imaginary-friend/package.json"]
    - id: T-S1-02
      slice: S1
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S1-01]
      title: "Add uuid + shared-types + @types/better-sqlite3 to apps/gateway/package.json (F-G-01/02/11)"
      files: ["apps/gateway/package.json"]
    - id: T-S1-03
      slice: S1
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S1-02]
      title: "Create .env.example documenting all S1 env vars"
      files: ["apps/gateway/.env.example"]
    - id: T-S1-04
      slice: S1
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S1-02]
      title: "Create schemas/config.ts (zod env schema)"
      files: ["apps/gateway/src/schemas/config.ts"]
    - id: T-S1-05
      slice: S1
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S1-04]
      title: "Create config.ts loader (calls schema.parse(process.env))"
      files: ["apps/gateway/src/config.ts"]
    - id: T-S1-06
      slice: S1
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S1-02]
      title: "Create plugins/request-id.ts (uuidv7 → Fastify genReqId)"
      files: ["apps/gateway/src/plugins/request-id.ts"]
    - id: T-S1-07
      slice: S1
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S1-02]
      title: "Create plugins/observability.ts (pino + redact list for audio_b64/transcript/frame_b64)"
      files: ["apps/gateway/src/plugins/observability.ts"]
    - id: T-S1-08
      slice: S1
      story: US-7
      priority: P1
      parallel: true
      depends_on: [T-S1-02]
      title: "Write ap-12.test.ts (banned realtime/whisper literals scan)"
      files: ["apps/gateway/tests/ap-12.test.ts"]
    - id: T-S1-09
      slice: S1
      story: US-7
      priority: P1
      parallel: true
      depends_on: [T-S1-02]
      title: "Write no-transcript-bytes-in-logs.test.ts (SR-002 — pino call-arg AST scan)"
      files: ["apps/gateway/tests/no-transcript-bytes-in-logs.test.ts"]
    - id: T-S1-10
      slice: S1
      story: US-9
      priority: P1
      parallel: true
      depends_on: [T-S1-02]
      title: "Write dep-allowlist.test.ts (SR-003 — broad analytics deny list)"
      files: ["apps/gateway/tests/dep-allowlist.test.ts"]
    - id: T-S1-11
      slice: S1
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S1-07]
      title: "Write health-cheap.test.ts (no DB read, 200 + shape)"
      files: ["apps/gateway/tests/health-cheap.test.ts"]
    - id: T-S1-12
      slice: S1
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S1-11]
      title: "Create routes/health.ts (GET /health cheap handler)"
      files: ["apps/gateway/src/routes/health.ts"]
    - id: T-S1-13
      slice: S1
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S1-12, T-S1-06, T-S1-07]
      title: "Create server.ts buildServer(config) wiring observability → request-id → /health"
      files: ["apps/gateway/src/server.ts"]
    - id: T-S1-14
      slice: S1
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S1-13]
      title: "Write boot-log.test.ts subset (build_id, node_version, fastify_version)"
      files: ["apps/gateway/tests/boot-log.test.ts"]
    - id: T-S1-15
      slice: S1
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S1-13]
      title: "Rewrite index.ts (SR-007 dev-only dotenv + buildServer().listen)"
      files: ["apps/gateway/src/index.ts"]
    - id: T-S1-16
      slice: S1
      story: US-5
      priority: P2
      parallel: true
      depends_on: [T-S1-15]
      title: "Write health-cheap-no-ratelimit.test.ts (F-9 — 100 rapid /health → 0 × 429; proves per-route rateLimit:false)"
      files: ["apps/gateway/tests/health-cheap-no-ratelimit.test.ts"]

    # ---------------- S2 ----------------
    - id: T-S2-01
      slice: S2
      story: US-3
      priority: P1
      parallel: false
      depends_on: [T-S1-15]
      title: "Create schemas/audit-row.ts (SR-001 kind + key_class enums + all §6.2 columns: request_id, session_id, ts_received, model_id?, input_moderation?, output_moderation?, refusal_reason?, latency_ms?, error?, investigation_hold)"
      files: ["apps/gateway/src/schemas/audit-row.ts"]
    - id: T-S2-02
      slice: S2
      story: US-10
      priority: P1
      parallel: false
      depends_on: [T-S1-15]
      title: "Create schemas/latency-markers.ts (LatencyMarkers shape)"
      files: ["apps/gateway/src/schemas/latency-markers.ts"]
    - id: T-S2-03
      slice: S2
      story: US-10
      priority: P1
      parallel: false
      depends_on: [T-S2-02]
      title: "Write latency-histogram.test.ts (p50/p95/p99 invariants)"
      files: ["apps/gateway/tests/latency-histogram.test.ts"]
    - id: T-S2-04
      slice: S2
      story: US-10
      priority: P1
      parallel: false
      depends_on: [T-S2-03]
      title: "Create lib/latency-histogram.ts"
      files: ["apps/gateway/src/lib/latency-histogram.ts"]
    - id: T-S2-05
      slice: S2
      story: US-3
      priority: P1
      parallel: false
      depends_on: [T-S2-01]
      title: "Create lib/retention.ts (pruneOlderThan(db, days=30) — spec authoritative; preserves investigation_hold=1 rows; calls db.pragma('incremental_vacuum'))"
      files: ["apps/gateway/src/lib/retention.ts"]
    - id: T-S2-06
      slice: S2
      story: US-3
      priority: P1
      parallel: false
      depends_on: [T-S2-01, T-S2-05]
      title: "Write audit-log-plugin.test.ts (WAL, auto_vacuum, SR-001 enums, onResponse, retention 30d)"
      files: ["apps/gateway/tests/audit-log-plugin.test.ts"]
    - id: T-S2-07
      slice: S2
      story: US-3
      priority: P1
      parallel: false
      depends_on: [T-S2-06]
      title: "Create plugins/audit-log.ts (better-sqlite3 WAL + auto_vacuum + audit.record decorator + global onResponse)"
      files: ["apps/gateway/src/plugins/audit-log.ts"]
    - id: T-S2-08
      slice: S2
      story: US-10
      priority: P1
      parallel: false
      depends_on: [T-S2-04, T-S2-07]
      title: "Modify plugins/observability.ts to expose app.latency decorator"
      files: ["apps/gateway/src/plugins/observability.ts"]
    - id: T-S2-09
      slice: S2
      story: US-3
      priority: P1
      parallel: false
      depends_on: [T-S2-07]
      title: "Modify server.ts to register audit-log between request-id and routes"
      files: ["apps/gateway/src/server.ts"]
    - id: T-S2-10
      slice: S2
      story: US-3
      priority: P1
      parallel: true
      depends_on: [T-S2-07]
      title: "Write audit-retention.test.ts (F-4 — 30d cutoff; investigation_hold=1 preserved; pino.info deletion-count; incremental_vacuum shrinks file)"
      files: ["apps/gateway/tests/audit-retention.test.ts"]
    - id: T-S2-11
      slice: S2
      story: US-3
      priority: P1
      parallel: true
      depends_on: [T-S2-09]
      title: "Write audit-write-failure-best-effort.test.ts (F-5 — forced DB-write fail → 200 + counter + pino.error; NFR-5)"
      files: ["apps/gateway/tests/audit-write-failure-best-effort.test.ts"]
    - id: T-S2-12
      slice: S2
      story: US-10
      priority: P1
      parallel: true
      depends_on: [T-S2-09]
      title: "Write latency-log-line.test.ts (F-6 — request.completed line has 4 latency fields; absent markers serialized as null, NOT omitted; NFR-6)"
      files: ["apps/gateway/tests/latency-log-line.test.ts"]

    # ---------------- S3 ----------------
    - id: T-S3-01
      slice: S3
      story: US-2
      priority: P1
      parallel: false
      depends_on: [T-S2-09]
      title: "Write ephemeral-token.test.ts (sign/verify round trip; wrong/tampered/expired)"
      files: ["apps/gateway/tests/ephemeral-token.test.ts"]
    - id: T-S3-02
      slice: S3
      story: US-2
      priority: P1
      parallel: false
      depends_on: [T-S3-01]
      title: "Create lib/ephemeral-token.ts (HMAC-SHA256 base64url + constant-time compare)"
      files: ["apps/gateway/src/lib/ephemeral-token.ts"]
    - id: T-S3-03
      slice: S3
      story: US-6
      priority: P1
      parallel: false
      depends_on: [T-S2-09]
      title: "Write nonce-filter.test.ts (LRU eviction, seen-after-add)"
      files: ["apps/gateway/tests/nonce-filter.test.ts"]
    - id: T-S3-04
      slice: S3
      story: US-6
      priority: P1
      parallel: false
      depends_on: [T-S3-03]
      title: "Create lib/nonce-filter.ts (createNonceFilter(capacity=10_000))"
      files: ["apps/gateway/src/lib/nonce-filter.ts"]
    - id: T-S3-05
      slice: S3
      story: US-3
      priority: P1
      parallel: false
      depends_on: [T-S2-09]
      title: "Write token-hash.test.ts (deterministic, length)"
      files: ["apps/gateway/tests/token-hash.test.ts"]
    - id: T-S3-06
      slice: S3
      story: US-3
      priority: P1
      parallel: false
      depends_on: [T-S3-05]
      title: "Create lib/token-hash.ts (SHA-256 hex)"
      files: ["apps/gateway/src/lib/token-hash.ts"]
    - id: T-S3-07
      slice: S3
      story: US-2
      priority: P1
      parallel: false
      depends_on: [T-S3-02]
      title: "Create schemas/session-envelope.ts (re-export shared-types SessionEnvelope)"
      files: ["apps/gateway/src/schemas/session-envelope.ts"]
    - id: T-S3-08
      slice: S3
      story: US-2
      priority: P1
      parallel: false
      depends_on: [T-S3-02, T-S3-04, T-S3-06]
      title: "Create plugins/auth.ts (FROZEN SEAM: bearerOk + voidEphemeral stub + /v1/session/start onRequest bearer-only)"
      files: ["apps/gateway/src/plugins/auth.ts"]
    - id: T-S3-09
      slice: S3
      story: US-2
      priority: P1
      parallel: false
      depends_on: [T-S3-08]
      title: "Write session-start.test.ts (happy 200 + 401 wire body `{error:'auth_invalid'}` + audit row kind+refusal_source)"
      files: ["apps/gateway/tests/session-start.test.ts"]
    - id: T-S3-10
      slice: S3
      story: US-2
      priority: P1
      parallel: false
      depends_on: [T-S3-09]
      title: "Create routes/session.ts with POST /v1/session/start handler"
      files: ["apps/gateway/src/routes/session.ts"]
    - id: T-S3-11
      slice: S3
      story: US-2
      priority: P1
      parallel: false
      depends_on: [T-S3-10]
      title: "Modify server.ts to register auth plugin + session route"
      files: ["apps/gateway/src/server.ts"]
    - id: T-S3-12
      slice: S3
      story: US-3
      priority: P1
      parallel: false
      depends_on: [T-S3-11]
      title: "Write refusal-source-coverage.test.ts (S3 paths covered; extended in S5)"
      files: ["apps/gateway/tests/refusal-source-coverage.test.ts"]

    # ---------------- S4 (parallel with S5) ----------------
    - id: T-S4-01
      slice: S4
      story: US-8
      priority: P1
      parallel: true
      depends_on: [T-S3-12]
      title: "Modify .env.example to add GATEWAY_TOKEN_HMAC_SECRET_PREV"
      files: ["apps/gateway/.env.example"]
    - id: T-S4-02
      slice: S4
      story: US-8
      priority: P1
      parallel: true
      depends_on: [T-S4-01]
      title: "Modify schemas/config.ts to add optional GATEWAY_TOKEN_HMAC_SECRET_PREV"
      files: ["apps/gateway/src/schemas/config.ts"]
    - id: T-S4-03
      slice: S4
      story: US-8
      priority: P1
      parallel: true
      depends_on: [T-S4-02]
      title: "Write rotation.test.ts (PREV verifies, neither fails)"
      files: ["apps/gateway/tests/rotation.test.ts"]
    - id: T-S4-04
      slice: S4
      story: US-4
      priority: P1
      parallel: true
      depends_on: [T-S3-12]
      title: "Write session-refresh.test.ts (happy 200, 401 expired, 401 missing)"
      files: ["apps/gateway/tests/session-refresh.test.ts"]
    - id: T-S4-05
      slice: S4
      story: US-6
      priority: P1
      parallel: true
      depends_on: [T-S3-12]
      title: "Write replay-protection.test.ts (nonce reuse → 401 + audit row kind=ephemeral_replay_rejected)"
      files: ["apps/gateway/tests/replay-protection.test.ts"]
    - id: T-S4-06
      slice: S4
      story: US-4
      priority: P1
      parallel: false
      depends_on: [T-S4-03, T-S4-04, T-S4-05]
      title: "Modify plugins/auth.ts (DISJOINT SECTION FROM S5): add /v1/session/refresh onRequest + dual-secret + replay check"
      files: ["apps/gateway/src/plugins/auth.ts"]
    - id: T-S4-07
      slice: S4
      story: US-4
      priority: P1
      parallel: false
      depends_on: [T-S4-06]
      title: "Modify routes/session.ts to add POST /v1/session/refresh handler"
      files: ["apps/gateway/src/routes/session.ts"]
    - id: T-S4-08
      slice: S4
      story: US-8
      priority: P2
      parallel: true
      depends_on: [T-S4-07]
      title: "Create docs/runbooks/secrets.md (FR-12 rotation procedure + dual-secret window)"
      files: ["docs/runbooks/secrets.md"]

    # ---------------- S5 (parallel with S4) ----------------
    - id: T-S5-01
      slice: S5
      story: US-5
      priority: P1
      parallel: true
      depends_on: [T-S3-12]
      title: "Modify .env.example to add six RATE_LIMIT_* env vars"
      files: ["apps/gateway/.env.example"]
    - id: T-S5-02
      slice: S5
      story: US-5
      priority: P1
      parallel: true
      depends_on: [T-S5-01]
      title: "Modify schemas/config.ts to add six RATE_LIMIT_* numeric env vars with defaults"
      files: ["apps/gateway/src/schemas/config.ts"]
    - id: T-S5-03
      slice: S5
      story: US-5
      priority: P1
      parallel: true
      depends_on: [T-S3-12]
      title: "Write rate-limit-per-session.test.ts (61st req/min → 429)"
      files: ["apps/gateway/tests/rate-limit-per-session.test.ts"]
    - id: T-S5-04
      slice: S5
      story: US-5
      priority: P1
      parallel: true
      depends_on: [T-S3-12]
      title: "Write rate-limit-cumulative.test.ts (1001st req via audit.countSessionEvents)"
      files: ["apps/gateway/tests/rate-limit-cumulative.test.ts"]
    - id: T-S5-05
      slice: S5
      story: US-5
      priority: P1
      parallel: true
      depends_on: [T-S3-12]
      title: "Write rate-limit-per-bearer.test.ts (501/day → 429, key_class=bearer_daily)"
      files: ["apps/gateway/tests/rate-limit-per-bearer.test.ts"]
    - id: T-S5-06
      slice: S5
      story: US-5
      priority: P1
      parallel: true
      depends_on: [T-S3-12]
      title: "Write rate-limit-per-ip.test.ts (31/min → 429, key_class=ip)"
      files: ["apps/gateway/tests/rate-limit-per-ip.test.ts"]
    - id: T-S5-07
      slice: S5
      story: US-5
      priority: P1
      parallel: true
      depends_on: [T-S3-12]
      title: "Write rate-limit-headers.test.ts (retry_after_seconds + X-Session-Id contract)"
      files: ["apps/gateway/tests/rate-limit-headers.test.ts"]
    - id: T-S5-08
      slice: S5
      story: US-3
      priority: P1
      parallel: false
      depends_on: [T-S5-04]
      title: "Modify plugins/audit-log.ts to add CREATE INDEX IF NOT EXISTS audit_session_id_idx"
      files: ["apps/gateway/src/plugins/audit-log.ts"]
    - id: T-S5-09
      slice: S5
      story: US-5
      priority: P1
      parallel: false
      depends_on: [T-S5-02, T-S5-03, T-S5-04, T-S5-05, T-S5-06, T-S5-07, T-S5-08, T-S5-15, T-S5-16]
      title: "Create plugins/rate-limit.ts (multi-axis: session/bearer/ip + cumulative via audit COUNT)"
      files: ["apps/gateway/src/plugins/rate-limit.ts"]
    - id: T-S5-10
      slice: S5
      story: US-6
      priority: P1
      parallel: false
      depends_on: [T-S5-09]
      title: "Modify plugins/auth.ts (DISJOINT SECTION FROM S4): fill voidEphemeral body via nonce-filter.add"
      files: ["apps/gateway/src/plugins/auth.ts"]
    - id: T-S5-11
      slice: S5
      story: US-5
      priority: P1
      parallel: false
      depends_on: [T-S5-10]
      title: "Modify routes/session.ts to wire X-Session-Id response header on every /v1/session/* response (CC-2)"
      files: ["apps/gateway/src/routes/session.ts"]
    - id: T-S5-12
      slice: S5
      story: US-5
      priority: P1
      parallel: false
      depends_on: [T-S5-11]
      title: "Modify server.ts to register rate-limit between audit-log and auth (CC-1)"
      files: ["apps/gateway/src/server.ts"]
    - id: T-S5-13
      slice: S5
      story: US-3
      priority: P2
      parallel: false
      depends_on: [T-S5-12]
      title: "Modify refusal-source-coverage.test.ts to extend with 429 audit-row refusal_source='rate_limit' (audit-only column; wire 429 uses refusal_reason)"
      files: ["apps/gateway/tests/refusal-source-coverage.test.ts"]
    - id: T-S5-14
      slice: S5
      story: US-9
      priority: P1
      parallel: true
      depends_on: [T-S5-12]
      title: "Write refusal-reason-source.test.ts (F-1 / CC-7 — TS-AST scan; fails on `refusal_reason` literals outside shared-types import; `error` field literals are NOT in scope per amended CC-7)"
      files: ["apps/gateway/tests/refusal-reason-source.test.ts"]
    - id: T-S5-15
      slice: S5
      story: US-5
      priority: P1
      parallel: true
      depends_on: [T-S3-12]
      title: "Write rate-limit-bearer-30d.test.ts (F-2 — vitest fake timers; 5001st req across 30d → 429 + audit key_class='bearer_30d')"
      files: ["apps/gateway/tests/rate-limit-bearer-30d.test.ts"]
    - id: T-S5-16
      slice: S5
      story: US-5
      priority: P1
      parallel: true
      depends_on: [T-S3-12]
      title: "Write rate-limit-env-override.test.ts (F-3 — RATE_LIMIT_BEARER_DAILY=100 + RATE_LIMIT_BEARER_30D=1000 honored; spec US-2 AS-5 / NFR-9)"
      files: ["apps/gateway/tests/rate-limit-env-override.test.ts"]

    # ---------------- S6 ----------------
    - id: T-S6-01
      slice: S6
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S4-08, T-S5-14]
      title: "Create plugins/sse.ts (fastify-sse-v2 register-only)"
      files: ["apps/gateway/src/plugins/sse.ts"]
    - id: T-S6-02
      slice: S6
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S6-01]
      title: "Write sse-smoke.test.ts (plugin registers, route count unchanged)"
      files: ["apps/gateway/tests/sse-smoke.test.ts"]
    - id: T-S6-03
      slice: S6
      story: US-5
      priority: P1
      parallel: false
      depends_on: [T-S6-01]
      title: "Write health-deep.test.ts (401 without ops bearer, 200 with, HealthDeep shape)"
      files: ["apps/gateway/tests/health-deep.test.ts"]
    - id: T-S6-04
      slice: S6
      story: US-5
      priority: P1
      parallel: false
      depends_on: [T-S6-03]
      title: "Modify routes/health.ts to add GET /health/deep (ops-bearer protected)"
      files: ["apps/gateway/src/routes/health.ts"]
    - id: T-S6-05
      slice: S6
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S6-04]
      title: "Modify server.ts to register sse plugin + /health/deep route"
      files: ["apps/gateway/src/server.ts"]
    - id: T-S6-06
      slice: S6
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S6-05]
      title: "Modify index.ts to emit full 11-field CC-8 boot log incl. bearer_extractability_posture"
      files: ["apps/gateway/src/index.ts"]
    - id: T-S6-07
      slice: S6
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S6-06]
      title: "Modify boot-log.test.ts to assert full 11-field form"
      files: ["apps/gateway/tests/boot-log.test.ts"]
    - id: T-S6-08
      slice: S6
      story: US-1
      priority: P1
      parallel: false
      depends_on: [T-S6-07]
      title: "Write acceptance.test.ts walking spec.md SC-1..SC-7"
      files: ["apps/gateway/tests/acceptance.test.ts"]
    - id: T-S6-09
      slice: S6
      story: US-7
      priority: P1
      parallel: true
      depends_on: [T-S6-06]
      title: "Write boot-log-production-mismatch.test.ts (F-7 — NODE_ENV=production + bad FLY_APP_NAME → warn line key=production_environment_mismatch; spec NFR-4)"
      files: ["apps/gateway/tests/boot-log-production-mismatch.test.ts"]
```
