# Research — Existing Gateway Surfaces (blind, pre-spec)

**Scope:** Catalogue existing patterns in `apps/gateway/**` and `packages/shared-types/**` for downstream feature work that will plug into the streaming voice-loop pipeline. **Does NOT reference the spec for feature 004; written from codebase + `architecture.md` / `domain-research.md` alone.**

---

## 1. Codebase Inventory

### 1.1 `apps/gateway/src/`

```
src/
  index.ts                    — entry point (starts server)
  server.ts                   — buildServer() factory; plugin registration order
  config.ts                   — loadConfig(env) → AppConfig
  schemas/
    audit-row.ts              — Zod AuditRow + AuditKind + KeyClass + RefusalSource enums
    config.ts                 — Zod AppConfig (env)
    latency-markers.ts        — Zod LatencyMarkers (4 markers: stt_ms, llm_ttft_ms, tts_first_audio_ms, end_to_end_ms)
    session-envelope.ts       — Zod (session start/refresh response shape)
  plugins/
    audit-log.ts              — better-sqlite3 WAL writer; decorates app.audit + app.latency; onResponse hook
    auth.ts                   — HMAC ephemeral tokens; bearer compare; nonce bloom filter
    rate-limit.ts             — multi-axis counters; 429 contract; voids ephemeral on breach
    sse.ts                    — registers fastify-sse-v2 (smoke only; no consumers)
    observability.ts          — pino logger + REDACT_PATHS
    request-id.ts             — UUID v7 generator
  routes/
    health.ts                 — /health (cheap) + /health/deep (ops-gated)
    session.ts                — POST /v1/session/start + POST /v1/session/refresh
  lib/
    ephemeral-token.ts        — HMAC sign + verify
    nonce-filter.ts           — LRU bloom filter
    token-hash.ts             — SHA-256 bearer hash
    retention.ts              — pruneOlderThan(db, days, log)
    latency-histogram.ts      — ring-buffer p50/p95/p99/n; current metrics = session_start_ms | session_refresh_ms
```

### 1.2 `packages/shared-types/src/`

```
src/
  index.ts                    — barrel
  primitives.ts               — RefusalReason enum (9 members), IsoTimestamp
  animation-cue.ts            — AnimationCueName, AnimationCue
  memory.ts                   — Companion, ChildProfile, MemorySnippet, MemoryRecord + validateMemoryEnvelopeSize()
  turn-envelope.ts            — KidSafeRequest (session_id + bearer_hash + audio_chunk + memory_envelope + activity_mode + client_caps)
  sse-response.ts             — KidSafeResponse discriminated union: token | cue | refusal | error
  providers/
    moderation.ts             — ModerationProvider interface (moderate(text) → ModerationResult)
    llm.ts, stt.ts, tts.ts, vision.ts — sister provider interfaces
```

---

## 2. Plugin-Registration Pattern (`server.ts`)

```ts
await app.register(auditLogPlugin, { dbPath: config.AUDIT_DB_PATH });
await app.register(authPlugin,    { config, previousSecret });
await app.register(rateLimitPlugin, { config });
await app.register(ssePlugin);
await registerHealthRoutes(app, { config, startedAtMs });
await registerSessionRoutes(app, { config });
```

**Invariants observed:**

1. Order is deterministic: observability → audit → auth → rate-limit → sse → routes. Anything that decorates `app.audit` or `app.auth` MUST register *before* routes.
2. All plugins use `fastify-plugin` (`fp`) so decorations propagate.
3. Plugin options are typed; tests build via `buildServer({ config: testConfig() })`.

---

## 3. Audit-Log Plugin Surface (`plugins/audit-log.ts`)

**Decorator on `app`:**

```ts
app.audit.record(row: Partial<AuditRow> & { kind: AuditKind; request_id: string }): void
app.audit.countSessionEvents(sessionId, sinceMs?): number
app.audit.pruneOlderThan(days?): number
app.audit.failuresTotal(): number
app.audit.db(): Database
app.latency: LatencyHistogram          // co-located decorator
```

**AuditRow columns (per `schemas/audit-row.ts`):**

- `request_id` (PK, TEXT, non-null)
- `session_id` (TEXT, nullable)
- `ts_received` (TEXT ISO-8601, non-null)
- `model_id`, `input_moderation`, `output_moderation`, `refusal_reason`, `refusal_source`, `latency_ms`, `error` (all optional)
- `investigation_hold` (INT, default 0)
- `kind` (TEXT, CHECK against 7 enum values)
- `key_class` (TEXT, nullable, CHECK against 4 enum values)

**Write semantics:** best-effort; failures incremented in `failuresTotal()` and logged via `pino.error`. NEVER propagate to client (NFR-5).

**onResponse hook:** logs a `request_completed` *log line* with latency markers but does NOT insert a row by itself — explicit row writes are the caller's responsibility.

---

## 4. Latency Histogram Surface (`lib/latency-histogram.ts`)

- Ring buffer, 1024 capacity, per-metric.
- Current `LatencyMetric` type is a closed union: `session_start_ms | session_refresh_ms`.
- `snapshot(metric)` returns `{ p50, p95, p99, n }`.
- **Gap:** the four streaming markers (`stt_ms`, `llm_ttft_ms`, `tts_first_audio_ms`, `end_to_end_ms`) exist as a Zod *type* (`schemas/latency-markers.ts`) and are emitted in the per-request `request_completed` log line, but they are NOT first-class histogram metrics — `app.latency.observe(...)` only accepts the session-related metrics today.

---

## 5. SSE Plugin Shape (`plugins/sse.ts`)

Trivial: registers `fastify-sse-v2`. No consumers in 003. The plugin uses dynamic `require` because the package ships CJS+ESM in a way that needs runtime resolution. Future SSE-using routes should write `reply.sse(eventGenerator)` (per `fastify-sse-v2 ^4` README).

**Smoke test pattern** (`tests/sse-smoke.test.ts`): assert `buildServer` succeeds and `/health` still 200s.

---

## 6. Rate-Limit Refusal-Emit Pattern (`plugins/rate-limit.ts`)

On 429:

```ts
app.audit.record({
  request_id: req.id, session_id, kind: "rate_limit_breach",
  key_class, refusal_source: "rate_limit",
  refusal_reason: refusalReason,           // RefusalReason.enum.rate_limit
});
reply.code(429).send({ refusal_reason: refusalReason, retry_after_seconds: ... });
```

**Pattern lessons:**

1. `RefusalReason` literals come from the shared-types enum, not inline strings (gate: `tests/refusal-reason-source.test.ts`).
2. Refusal-emitting plugins are responsible for writing their own audit row.
3. Side effects (voiding ephemeral) happen before the response is sent.

---

## 7. `RefusalReason` & `KidSafeResponse` Types

**`RefusalReason` enum** (`primitives.ts`):

```
"profanity" | "nsfw" | "unsafe_topic" | "crisis" | "hallucination_risk"
| "physical_safety" | "rate_limit" | "memory_envelope_too_large" | "unknown"
```

**`KidSafeResponse` discriminated union** (`sse-response.ts`):

- `{ type: "token", delta }` — token deltas
- `{ type: "cue", name, intensity, delay_ms }` — animation cues (AnimationCueName: `float | pop | wave | slide | ripple | pulse | shimmer`)
- `{ type: "refusal", refusal_reason, copy }` — refusal events
- `{ type: "error", code, message }`

**Implication:** an "activity-mode-shuffle hint" attached to a refusal-loop-escape event would need to ride on a `cue` (not a `refusal`) — or extend the union (forbidden, shared-types is frozen). Solution: emit a separate `cue` event alongside the `refusal` (two SSE events in sequence). The `cue` union does NOT currently carry payload beyond name/intensity/delay; an extension would require shared-types extension. **Workaround:** convey the `suggestActivity` hint via a pre-existing cue name + a side-channel — e.g., reusing the `cue` event with a known `name` (e.g., `pulse`) but with a contract that consumers interpret `name: pulse + delay_ms: 0 + intensity: <activity-mode-code>` as the activity-mode-shuffle. **Cleaner alternative:** add the `suggestActivity` into the `refusal` event's `copy` field as a structured suffix (e.g., `[suggest:play]`), since the consumer (feature 005/007) renders `copy` to the child anyway. **Recommendation surfaced for Intent:** confirm whether to use the cue-with-name-overload pattern or copy-suffix pattern.

---

## 8. Test Harness Conventions

- **Runner:** `vitest run` (workspace at `apps/gateway`).
- **HTTP shape:** prefer `app.inject({ method, url, headers, payload })` over supertest where possible (faster, no port binding). Supertest is used for SSE / streaming tests in 003.
- **Plugin tests:** build the app via `buildServer({ config: testConfig() })` with a `silent` log level.
- **In-memory DB:** `AUDIT_DB_PATH: ":memory:"` for unit tests.
- **Fake timers:** `vi.useFakeTimers()` for window-based tests (rate-limit-bearer-30d, audit-retention).
- **Stub providers / fetch:** the moderation provider in shared-types is an interface (`ModerationProvider`); test injection is straightforward by passing a stub to the plugin's options. For the production OpenAI wiring, prefer `globalThis.fetch` (Node 22 has it native) over the `openai` SDK if possible — keeps the dep surface small.
- **CI policy gates** (must stay green): `dep-allowlist.test.ts`, `no-transcript-bytes-in-logs.test.ts`, `refusal-reason-source.test.ts`.

---

## 9. Architecture / Domain References (read but not implementation)

- `architecture.md` §3 — Moderation row → `omni-moderation-latest`.
- `architecture.md` §5 — Streaming voice-loop pipeline diagram (Gateway → Pre-LLM moderation + system-prompt assembler → LLM → Post-LLM moderation (sliding window) + animation-cue demux → TTS); Request envelope schema; Responsibilities-by-boundary table (System-prompt assembly, Pre-LLM moderation, Post-LLM moderation, Refusal taxonomy + kid-redirect copy).
- `architecture.md` §6.2 — Audit-log schema (matches `schemas/audit-row.ts`).
- `architecture.md` §7 — Error handling: refusal-loop escape, crisis-topic redirect.
- `architecture.md` §9 — Anti-patterns AP-04 (persona drift), AP-07 (refusal-loop trust break), AP-15 (crisis topic), AP-19 (unsafe physical-action), AP-20 (persona-as-authority).
- `domain-research.md` §4 Reference A — kid-safe LLM envelope reference architecture.
- `domain-research.md` §7 — false-negative / false-positive moderation evidence.

---

## 10. Gaps / Risks Surfaced by Codebase Inspection

1. **`LatencyHistogram` metric union is closed and `session_*` only.** Streaming-pipeline markers will require extending the union (additive, backward-compatible).
2. **`KidSafeResponse.cue` event has no `suggestActivity` field.** Shared-types is frozen — encoding the AP-07 "activity-mode-shuffle hint" requires a representation choice (see §7 above). Surface in Intent.
3. **`openai` SDK is already in deps** (v6.37) — moderation API call could use it OR raw `fetch`. The `dep-allowlist` test would catch any analytics SDK; OpenAI is not banned. **Recommendation:** use raw `fetch` to keep the surface minimal and avoid an SDK pin; the `openai` dep is already present for feature 007 LLM streaming.
4. **`countSessionEvents` is index-backed** by `idx_audit_session_time` — useful for any per-session refusal counting (e.g., refusal-loop), though the in-memory option is faster.
5. **`request_completed` log line is always emitted** by the audit-log onResponse hook. Any plugin that writes a row tied to `req.id` should INSERT or REPLACE (the prepared statement already uses `INSERT OR REPLACE`).
6. **The provider interface `ModerationProvider.moderate(text)` accepts a single string** — no batching. Sliding-window implementations will call it multiple times per turn; this is expected.
7. **No streaming-token primitive yet** — feature 007 will own the LLM stream. The post-LLM plugin in 004 needs a *consumable* interface (e.g., an async iterable of token deltas) without owning the LLM call itself. Design the post-LLM plugin to take an `AsyncIterable<string>` (or similar) and yield SSE-friendly events.

---

## 11. Vocabulary Discoveries → `CONTEXT.research-vocabulary.md`

See sidecar `CONTEXT.research-vocabulary.md` for the candidate term list extracted from the codebase.
