# Feature Context — 003 Gateway Foundation & Auth

**Feature folder:** `crispy-docs/projects/003-imaginary-friend/features/003-gateway-foundation-and-auth/`
**Status:** Draft (created during Clarify phase)
**Owner phase:** Clarify (ubiquitous-language sidecar)

This file pins the canonical terminology used in `spec.md` so downstream phases (Research, Intent, Outline, Plan, Implement) use the same words for the same concepts. Terms are short on purpose — full definitions live in `architecture.md`.

---

## Canonical Terms

| Term | Definition | Source anchor |
|------|------------|---------------|
| **Gateway** | The Fastify ^5 Node 22 LTS server at `apps/gateway`. The ONLY repo allowed to hold the OpenAI API key. Physical embodiment of `vision.md` TH-06 kid-safe LLM envelope. | `architecture.md §4` (`imaginary-friend-gateway` row) |
| **Bearer** | The build-time-injected shared secret in the mobile bundle (`GATEWAY_BEARER`). Identifies the *app build*, NOT a child or a parent. Extractable from a rooted/jailbroken device; rate-limit-bounded compensating control. | `architecture.md §3` Auth row; `architecture.md §7` *Bearer extractability — residual risk acknowledgement* (F-M-06) |
| **Bearer hash** | A SHA-256 digest of the raw bearer. Used inside the HMAC payload so the bearer itself never travels in audit-log rows or in token-binding material on disk. | `architecture.md §7` *Per-session ephemeral token* |
| **Ephemeral token** | A 30-minute, HMAC-SHA-256-signed token bound to `{bearer_hash, session_id, server_time, nonce}`. Minted by `POST /v1/session/start`; refreshed by `POST /v1/session/refresh`. Stateless (no server-side store). | `architecture.md §7` *Per-session ephemeral token* |
| **Session envelope** | Conceptual umbrella term for the `{ ephemeral_token, ttl_seconds, server_time, session_id }` payload returned by `POST /v1/session/start` / `POST /v1/session/refresh`. NOT to be confused with the `KidSafeRequest` *request envelope* — that's the 007-streaming-proxy concept (`architecture.md §5` *Request envelope (POST /v1/turn)*). | This spec |
| **Session ID** | UUID v7 generated per app-launch by the gateway on `POST /v1/session/start`. Carries no child identifier. Independent rate-limit counter key. | `architecture.md §6.2`; §7 *Rate limiting* |
| **Nonce** | A cryptographic unique value embedded in every ephemeral-token mint. Stored in an in-memory bloom filter for a 10-minute rolling window for replay protection. | `architecture.md §7` *Per-session ephemeral token* |
| **Nonce window** | The 10-minute rolling period during which a replayed nonce will be detected by the bloom filter. Bounded; the 30-minute token TTL is the outer envelope. | This spec, US-6 |
| **HMAC secret** | The per-instance Fly secret `GATEWAY_TOKEN_HMAC_SECRET` used to sign ephemeral tokens. Rotated every 90 days per `docs/runbooks/secrets.md` with a 24-hour dual-secret window. | This spec, US-8; OQ-HMAC-ROTATION |
| **Previous HMAC secret** | The optional Fly secret `GATEWAY_TOKEN_HMAC_SECRET_PREVIOUS` that exists for 24 hours during rollover. The verifier accepts a match against EITHER secret; only the current secret is used for new mints. | This spec, US-8 |
| **Ops bearer** | The diagnostics-only secret `OPS_BEARER`, distinct from `GATEWAY_BEARER`. Required for `GET /health/deep`. Principle of least privilege: leaked `OPS_BEARER` cannot mint tokens; leaked `GATEWAY_BEARER` cannot read deep diagnostics. | This spec, US-5 |
| **Audit row** | A single row in `apps/gateway/data/audit.sqlite` per request. Schema per `architecture.md §6.2`. No transcript bytes in shipping builds. Retention ≤ 30 days. | `architecture.md §6.2` |
| **Investigation hold** | Per-row flag on the audit log (`investigation_hold=1`) that exempts a row from the nightly 30-day retention `DELETE`. Used when a regression investigation requires longer retention. | `architecture.md §6.2` |
| **Refusal reason** | A member of the `RefusalReason` enum (defined in `imaginary-friend-shared-types`, feature 001). Values used in *this* feature: `auth_invalid`, `auth_replay`, `rate_limit`. (Sandwich-feature 004 adds `moderation_*`, `crisis_redirect`, etc.) | `architecture.md §3` Validation row; shared-types feature 001 |
| **Rate-limit budget** | A tuple of (key class, window, ceiling) defining how many requests a single key may make. Three key classes: `session_id`, `bearer`, `ip`. Six budgets total (see `architecture.md §7` *Rate limiting*). | `architecture.md §7` *Rate limiting* |
| **Threshold breach** | The event of any key class exceeding its budget. Response: HTTP 429 + `refusal_reason: "rate_limit"` + ephemeral-token voiding + audit row. | This spec, US-2 |
| **Bearer extractability posture** | Boot-log marker `bearer_extractability_posture: supervised_demo_only` declaring that this gateway is NOT in a public-distribution stance. Future flip to attestation-based (App Attest / Play Integrity) is OQ-08 territory. | `architecture.md §7` F-M-06; §10 OQ-08 |
| **Health (cheap)** | `GET /health` — unauthenticated, no DB, ≤ 5 ms p95, rate-limit-exempt. Consumed by the Fly orchestrator. | This spec, US-5; OQ-HEALTH |
| **Health (deep)** | `GET /health/deep` — `OPS_BEARER`-gated, returns SQLite write probe + nonce filter size + uptime + audit-failure counter + build-id. Rate-limited normally. Consumed by humans + on-call. | This spec, US-5; OQ-HEALTH |
| **Latency marker** | One of the four named timing measurements: `stt`, `llm_ttft`, `tts_first_audio`, `end_to_end`. Emitted in every `request.completed` log line; absent markers emit `null` (not omitted) for schema stability. | `architecture.md §3` Logging row; §7 *Logging / observability* |
| **Dep-allowlist check** | CI step that reads `pnpm-lock.yaml` for the gateway and fails if any banned analytics SDK (Mixpanel / Amplitude / Segment / Firebase Analytics / PostHog / Heap / Sentry-analytics-mode) appears in the resolution. Realises `architecture.md §9 AP-12`. | `architecture.md §9 AP-12`; this spec, US-9 |
| **Supervised-demo posture** | The deployment stance for this PoC: devices are team-owned, parents observe but never sideload to personal devices, internal-track distribution only. Compensating posture for F-M-06 bearer extractability. | `architecture.md §8` (Environments table — `demo` row); `vision.md A-03` strengthened |

---

## Resolved Decisions

- **HMAC rotation lives in a real runbook AND in code** (dual-secret window). Cadence: 90 days. Rollover window: 24 hours. — OQ-HMAC-ROTATION.
- **Audit log is a single rolling SQLite DB**, NOT file-per-day. Nightly `DELETE WHERE ts_received < now()-30d` + `PRAGMA incremental_vacuum`. Investigation-hold flag exempts rows from `DELETE`. — OQ-AUDIT-ROTATION.
- **Two health endpoints**: cheap `/health` for Fly, ops-gated `/health/deep` for diagnostics. Two bearers (`GATEWAY_BEARER`, `OPS_BEARER`) for separation of concerns. — OQ-HEALTH.
- **Per-bearer rate cap is the named compensating control** for the bearer-extractability residual risk (F-M-06). The gateway emits a boot-log posture marker so the supervised-demo stance is auditable in flight.
- **No transcript bytes anywhere** in shipping-build logs. CI grep gate enforces.

---

## Unresolved Ambiguities

*None remain at spec time.* The three project-level open questions from `feature-map.md` are all resolved in `spec.md §Open Questions Resolved`. Possible research-phase follow-ups are listed in `spec.md §Open Questions (Remaining)` but are non-blocking — they will be answered by blind code analysis during the Research phase.

---

## Domain Relationships

- **Bearer ←→ Sessions**: One bearer (build) can mint many `session_id`s, each independently rate-limited.
- **Session ID ←→ Ephemeral Tokens**: One `session_id` can have many sequential ephemeral tokens (rotation on 429, schema-version mismatch, or explicit refresh). At any instant, only the most recent token under a `session_id` is valid.
- **Ephemeral Token ←→ Nonce**: One-to-one. A token's nonce is its replay-protection identifier.
- **Audit Row ←→ Request ID**: One-to-one. Every request (success or 4xx/5xx) gets exactly one audit row, written via the `onResponse` hook, best-effort.
- **HMAC Secret ←→ HMAC Secret Previous**: At most two secrets are active simultaneously, only during the 24-hour rotation window. Steady state is one secret.
- **`refusal_reason` (this feature: `auth_invalid` / `auth_replay` / `rate_limit`) ←→ `RefusalReason` enum (shared-types)**: Subset relationship. Sibling feature 004 will add the moderation-related members; this feature ships only the auth/rate-limit subset.

---

## Source References

- `vision.md` §2 (TH-06 kid-safe LLM envelope vision)
- `domain-research.md` §4 Reference A (kid-safe gateway pattern, source justification)
- `architecture.md` §3 (Tech stack — Backend framework, Auth, Logging, Database rows)
- `architecture.md` §4 (Repositories — `imaginary-friend-gateway` row)
- `architecture.md` §5 (Service boundaries — Audit log + Latency instrumentation responsibility rows)
- `architecture.md` §6.2 (Gateway audit-log schema)
- `architecture.md` §7 (Rate limiting, Per-session ephemeral token, Configuration / secrets, Bearer extractability — residual risk acknowledgement (F-M-06))
- `architecture.md` §8 (Environments table — `demo` row, supervised-demo posture)
- `architecture.md` §9 AP-12 (Analytics SDK leakage — hard rule)
- `architecture.md` §10 OQ-08 (App Attest / Play Integrity migration — out of scope for this feature)
- `feature-map.md` lines ~196-201 (003 brief verbatim)
- `scaffold-report.md` (F-2 closed; `fastify-sse-v2 ^4` unscoped installed; `@fastify/rate-limit ^10`, `pino ^10`, `better-sqlite3 ^12` installed)
- `project-manifest.yaml` `feature_graph[003]` (theme TH-06, P1, estimated_slices=6, depends_on=[001], auto_split_from=kid-safe-gateway-core)
