# CONTEXT — Research Vocabulary Candidates

Terms discovered during blind codebase research that should appear in `CONTEXT.md` (post-merge).

| Term | Provisional definition | Source |
|------|------------------------|--------|
| `app.audit.record(row)` | Decorated method for writing one audit row; best-effort | `plugins/audit-log.ts:122` |
| `app.audit.countSessionEvents(sessionId, sinceMs?)` | Counts non-`session_start_unauthorized` rows for a session | `plugins/audit-log.ts:154` |
| `app.audit.db()` | Returns the raw `better-sqlite3.Database` | `plugins/audit-log.ts:172` |
| `app.latency.observe(metric, valueMs)` | Records a value into a per-metric ring buffer | `lib/latency-histogram.ts:44` |
| `app.latency.snapshot(metric)` | Returns `{p50,p95,p99,n}` | `lib/latency-histogram.ts:50` |
| `LatencyMetric` | Closed union of metric names (currently `session_start_ms | session_refresh_ms`) | `lib/latency-histogram.ts:4` |
| `LatencyMarkers` | Zod schema for the 4 streaming markers always present in the request-completed log line | `schemas/latency-markers.ts` |
| `AuditKind` enum | 7 values; CHECK constraint at DB layer | `schemas/audit-row.ts:7` |
| `RefusalSource` enum | 3 values: `gateway_bearer` / `ephemeral_replay` / `rate_limit`. Will need extension for moderation refusals — but the column is plain TEXT so values can simply be added at write time. | `schemas/audit-row.ts:26` |
| `RefusalReason` (shared-types) | 9-member enum; `profanity`/`nsfw`/`unsafe_topic`/`crisis`/`hallucination_risk`/`physical_safety`/`rate_limit`/`memory_envelope_too_large`/`unknown` | `packages/shared-types/src/primitives.ts:14` |
| `KidSafeResponse` (shared-types) | Discriminated SSE event union: `token`/`cue`/`refusal`/`error` | `packages/shared-types/src/sse-response.ts:5` |
| `ModerationProvider` (shared-types) | `{ moderate(text): Promise<ModerationResult> }` | `packages/shared-types/src/providers/moderation.ts:13` |
| `ModerationResult` | `{ flagged, categories: string[], scores?: Record<string,number> }` | same |
| `Companion.archetype` | `"pip" \| "mochi" \| "violet" \| "sunny" \| "minty"` | `packages/shared-types/src/memory.ts:6` |
| `activity_mode` | `"story" \| "math" \| "learning" \| "play" \| "open-chat"` | `packages/shared-types/src/turn-envelope.ts:16` |
| `REDACT_PATHS` | pino redact list (audio_b64, transcript, frame_b64) | `plugins/observability.ts:10` |
| `fp` | `fastify-plugin` HOC — required for decorator propagation | various |
| `app.inject` | Fastify in-process request injector — preferred test transport | `tests/sse-smoke.test.ts:33` |
| `INSERT OR REPLACE` | Audit-log insert idempotency strategy | `plugins/audit-log.ts:93` |
| **Persona block** | (architecture term) the per-archetype text block in the system prompt | `architecture.md §5` |
| **Persona-scope clause** | The verbatim "I'm just a friend who likes stories — for that question, ask a grown-up." | `architecture.md §9 AP-20` |
| **Activity-mode block** | The per-mode (story/math/learning/play/open-chat) system-prompt section | `architecture.md §5` |
| **Refusal-taxonomy block** | The system-prompt section enumerating refusal categories the model must respect | `architecture.md §5` |
| **Sliding-window moderation** | Post-LLM streaming-token classification at a periodic cadence | `architecture.md §5` |
| **Refusal-loop-escape** | The AP-07 mitigation: 3 same-topic refusals → softer redirect + activity shuffle | `architecture.md §7` + AP-07 |
| **Crisis redirect** | The AP-15 grown-up-redirect path for self-harm / abuse / suicide / severe-distress topics | `architecture.md §9 AP-15` |
| **Hazard list (AP-19)** | knives / medicine / batteries / fire / electricity / climbing-high / water-without-supervision / sharp-tools / chemicals / pets-without-permission | this feature |
