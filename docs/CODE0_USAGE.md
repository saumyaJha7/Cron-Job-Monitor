# CodeZero / AI-Assisted Development Usage

## Activity: Implement Monitor CRUD Frontend

### Problem Addressed
Build the React + TypeScript Monitor CRUD frontend integrating with Better Auth session routes and the five Express `/api/monitor` endpoints, including protected routing, TanStack Query caching, React Hook Form + Zod validation, responsive dashboard table/cards, monitor details with heartbeat URL copy, and create/edit/delete dialogs.

### How Assistance Was Used
- Inspected existing frontend (`package.json`, `vite.config.ts`, `tsconfig.app.json`, `AuthCard.tsx`, `auth-client.ts`) and backend Monitor CRUD response contracts.
- Installed required dependencies (`tailwindcss`, `@tailwindcss/vite`, `lucide-react`, `react-router-dom`, `@tanstack/react-query`, `react-hook-form`, `@hookform/resolvers`, `zod`, Radix UI dialog/alert-dialog/dropdown-menu primitives, `clsx`, `tailwind-merge`).
- Implemented the API client (`monitor.api.ts`), Zod form schema (`monitor.schema.ts`), formatting utilities (`format.ts`), TanStack Query client/hooks (`query-client.ts`, `useMonitors.ts`), accessible `ui/` primitives, monitor dashboard/details pages, and `DESIGN_DECISIONS.md` updates.

### Independently Reviewed / Verified
- Verified TypeScript compilation (`tsc -b`), production bundle (`vite build`), and linter (`oxlint`) with zero warnings/errors.
- Verified formatting/conversion utilities and Zod form validation edge cases via automated Bun assertions.

### Outcome & Pending Developer Verification
- **Outcome:** Frontend compiles, lints, and builds cleanly with all Monitor CRUD pages, dialogs, and auth route guards wired to the backend API contract.
- **Pending manual verification:** End-to-end browser testing with live backend + MongoDB Atlas (Google/GitHub OAuth login redirect, creating/editing/deleting monitors, clipboard copy in browser, responsive visual inspection across mobile/tablet/desktop viewports).

---

## Activity: Implement Heartbeat Ingestion & Frontend Integration Instructions

### Problem Addressed
Implement unauthenticated token-based heartbeat ingestion (`POST /api/heartbeat/:secretToken`) using atomic `$max` / `$set` updates while preserving CRUD CSRF protection, token redaction in error logs, and replacing the Monitor Details integration placeholder with copyable cURL instructions and a manual Refresh action.

### How Assistance Was Used
- Inspected `app.ts`, `monitor.model.ts`, `MonitorDetailsPage.tsx`, and `HeartbeatUrl.tsx`.
- Implemented `heartbeat.controller.ts` and `heartbeat.routes.ts`, mounted `/api/heartbeat` in `app.ts` prior to `verifyTrustedOrigin` so external cron clients without cookies or `Origin` headers are accepted while keeping CRUD CSRF protection intact.
- Extracted `useCopyToClipboard` hook shared by `HeartbeatUrl.tsx` and the new cURL integration section in `MonitorDetailsPage.tsx`, and added a manual Refresh button calling TanStack Query `refetch()`.
- Documented the seven heartbeat design decisions in `docs/DESIGN_DECISIONS.md`.

### Independently Reviewed / Verified
- Verified backend TypeScript compilation (`tsc --noEmit`) and frontend TypeScript, Vite build, and `oxlint` (`0` warnings, `0` errors).
- Verified `POST /api/heartbeat/:secretToken` format validation (`400` short/long/non-hex without DB queries), unknown token (`404`), `GET` rejection (`404`), transitions (`pending` / `healthy` / `down` -> `healthy`), `$max` timestamp ordering on concurrent/out-of-order updates, token redaction in error logs, and no exposure of monitor documents/tokens using an isolated offline test harness.

### Outcome & Pending Developer Verification
- **Outcome:** Backend and frontend compile, lint, and pass isolated behavioral checks.
- **Pending manual verification:** Live Atlas end-to-end testing via `curl -fsS -X POST "<heartbeatUrl>"`, verifying `lastPingedAt` / `status` updates in Atlas and on `MonitorDetailsPage` after clicking Refresh, and verifying clipboard copy in a browser.

---

# Antigravity AI Assistance Log

> Note: The activity below was assisted by **Antigravity** (distinct from Code0 VS Code extension usage above).

## Activity: Implement Background Monitoring Worker

### Problem Addressed
Detect missed heartbeats for `healthy` monitors asynchronously on a recurring delay (`MONITOR_CHECK_INTERVAL_MS`, default `10000` ms) using database-side `$expr` evaluation inside `Monitor.updateMany`, with recursive `setTimeout` scheduling, safe error handling, and graceful `SIGINT`/`SIGTERM` shutdown.

### How Antigravity Assisted
- Inspected `backend/src/index.ts`, `backend/.env`, `backend/.env.example`, `backend/src/models/monitor.model.ts`, `backend/src/controllers/heartbeat.controller.ts`, and `frontend/src/pages/DashboardPage.tsx`.
- Implemented `backend/src/workers/monitor.worker.ts` (`getMonitorCheckIntervalMs`, `checkMonitors`, `startMonitorWorker`, `stopMonitorWorker`).
- Wired `startMonitorWorker()` and `stopMonitorWorker()` (with a `10000ms` forced-exit fallback) into `backend/src/index.ts`, and added `MONITOR_CHECK_INTERVAL_MS=10000` to `backend/.env` and `backend/.env.example`.
- Added a manual `Refresh` button to `frontend/src/pages/DashboardPage.tsx` using existing TanStack Query `refetch()`.
- Updated `docs/DESIGN_DECISIONS.md` with the worker decisions and accepted MVP limitations.

### Independently Reviewed / Verified (Antigravity Automated Checks)
- Verified backend and frontend TypeScript compilation, Vite production build, and `oxlint` (`0` warnings, `0` errors).
- Verified `getMonitorCheckIntervalMs()` validation, recursive `setTimeout` non-overlap, error resilience, duplicate start/stop idempotency, shutdown awaiting active scans, and exact `Monitor.updateMany` filter/deadline boundary logic in an isolated offline test harness.

### Pending Developer Verification
- Live MongoDB Atlas end-to-end lifecycle test: create monitor (`pending`) -> send heartbeat (`healthy`) -> wait past `interval + gracePeriod` -> verify worker logs `[MonitorWorker] Marked 1 monitor as down` -> refresh dashboard/details UI (`down`) -> send recovery heartbeat (`healthy`) -> refresh UI (`healthy`).
- Live process `SIGINT`/`SIGTERM` graceful shutdown verification.

---

## Activity 1 — Concurrency and Per-Monitor Mutex Analysis

### Problem Addressed

Understand and verify how the application prevents race conditions between
heartbeat ingestion, downtime detection, incident creation and recovery.
The analysis focused on the process-local per-monitor mutex and its integration
with heartbeat, worker, incident, edit and delete paths.

### CodeZero Assistance

CodeZero analyzed the actual repository and explained:

- Race conditions between heartbeat ingestion and downtime detection.
- The promise-based per-monitor mutex and normalized monitor keys.
- Conditional lock-map cleanup and lock release through `finally`.
- Concurrent heartbeat timestamp protection using MongoDB `$max`.
- Isolation between different monitor keys.
- Process-local synchronization limitations.
- The possibility that an indefinitely pending operation retains a lock.

CodeZero also identified that incident and recovery notifications can be
published out of order because publication occurs outside the monitor mutex.

### Relevant Source Files

- `backend/src/utils/monitor-lock.ts`
- `backend/src/controllers/heartbeat.controller.ts`
- `backend/src/workers/monitor.worker.ts`
- `backend/src/services/incident.service.ts`
- `backend/src/controllers/monitor.controller.ts`
- `backend/src/models/monitor.model.ts`
- `backend/src/models/incident.model.ts`
- `backend/tests/monitor-lock.test.ts`
- `backend/tests/incidents.test.js`
- `docs/decisions/ADR-005-mutex.md`
- `docs/decisions/ADR-004-worker.md`
- `docs/decisions/ADR-006-repair.md`

### Independent Verification

The following commands were executed from `backend/`.

```powershell
bun test tests/monitor-lock.test.ts
```

Observed result:

- 1 passed
- 0 failed
- 5 `expect()` calls
- 37 ms total execution time

The integration test was run with:

```powershell
$env:RUN_INCIDENT_DB_TESTS="1"
bun test tests/incidents.test.js
```

Observed result:

- 1 passed
- 0 failed
- 99 `expect()` calls
- 29.66 seconds total execution time
- The isolated MongoDB test database was successfully removed
- Duplicate open incident insertion was rejected
- Lifecycle, ownership, concurrency and partial failure checks passed

The two test files therefore produced 2 passed tests, 0 failed tests and
104 assertions total. Error logs printed during the integration test were
associated with intentionally injected failure scenarios.

The user supplied screenshots corresponding to these test executions. The
screenshots show the same pass counts, assertion counts and test durations.

### Critical Evaluation

CodeZero suggested that a heartbeat winning the lock could make the monitor no
longer healthy. That explanation was imprecise.

An ordinary healthy heartbeat preserves the healthy state while refreshing
`lastPingedAt`, which moves the overdue deadline forward. The lock prevents
the worker from detecting downtime from a stale monitor snapshot, while the
MongoDB `$max` update preserves the newest receipt timestamp.

### Engineering Decision

Notification publication remains outside the mutex. This avoids extending the
critical section with Redis owner lookup and queue operations. The
publication-order limitation is now documented in
`docs/decisions/ADR-012-notification-delivery.md` and
`docs/KNOWN_LIMITATIONS.md`.

Moving enqueueing inside the mutex would reduce the ordering window, but it
would not independently guarantee email delivery order because asynchronous
workers and retries can still reorder delivery. Strict notification ordering
is therefore outside the current MVP scope.

The process-local mutex has no timeout or cancellation. An operation that
never settles can retain the per-monitor tail and map entry indefinitely.
This limitation is documented in `docs/decisions/ADR-005-mutex.md` and
`docs/KNOWN_LIMITATIONS.md`.

### Outcome

The existing concurrency design passed the independent automated verification
performed for this activity.

No application logic changes were required. The activity resulted only in
documentation updates describing the verified behavior and its accepted
limitations.

### Learning

- A per-monitor FIFO queue prevents same-monitor transitions from overlapping
  within one backend process.
- Lock release in `finally` allows waiting operations to continue after a
  rejected operation.
- Conditional map cleanup prevents an older lock release from deleting a newer
  tail.
- Independent monitor keys can proceed concurrently.
- The mutex does not coordinate separate backend processes or external writers.
- Publication outside the lock preserves monitoring availability but permits
  incident/recovery enqueue reordering.

---

## Activity 2 — MongoDB Indexes and Query Optimization

### Problem Addressed

Evaluate the existing MongoDB indexes, query efficiency, heartbeat retention,
database-level consistency guarantees and future scalability limitations.

### CodeZero Assistance

CodeZero analyzed the actual repository and explained:

- Monitor indexes.
- The heartbeat compound index.
- The incident compound index.
- The 30-day TTL retention policy.
- The partial unique incident index.
- Compound index prefix behavior.
- Dynamic deadline calculation in the monitoring worker.
- Potential future indexes and scalability improvements.

### Relevant Source Files

- `backend/src/models/monitor.model.ts`
- `backend/src/models/heartbeat.model.ts`
- `backend/src/models/incident.model.ts`
- `backend/src/controllers/monitor.controller.ts`
- `backend/src/services/incident.service.ts`
- `backend/src/workers/monitor.worker.ts`
- `backend/tests/incidents.test.js`
- `docs/decisions/ADR-001-history-storage.md`
- `docs/decisions/ADR-002-incident-indexes.md`
- `docs/decisions/ADR-004-worker.md`
- `docs/decisions/ADR-007-deletion.md`

### Independent Verification

The following mongosh operations were executed against the application's
MongoDB Atlas database:

```javascript
db.monitors.getIndexes()
db.heartbeats.getIndexes()
db.incidents.getIndexes()
```

All nine expected indexes were confirmed:

Monitor collection:

- `_id`
- `userId`
- `secretToken` with a unique constraint

Heartbeat collection:

- `_id`
- `{ monitorId: 1, receivedAt: -1 }`
- `{ receivedAt: 1 }` with `expireAfterSeconds: 2592000`

Incident collection:

- `_id`
- `{ monitorId: 1, startedAt: -1 }`
- `{ monitorId: 1 }` with a unique constraint and
  `partialFilterExpression: { resolvedAt: null }`

The TTL configuration corresponds to 30 days. Actual TTL expiration timing was
not experimentally tested.

The partial unique index was independently verified during Activity 1 through
the database-backed incident integration test, which rejected duplicate
unresolved incidents.

### Query Execution Plan Verification

`explain("executionStats")` was executed for the heartbeat and incident history
queries using an existing monitor ID, descending timestamp sorting and a limit
of 50.

Heartbeat query:

- Index: `monitorId_1_receivedAt_-1`
- Stages: `IXSCAN` -> `FETCH` -> `LIMIT`
- `executionSuccess`: `true`
- Documents returned: 3
- Documents examined: 3
- Index keys examined: 3
- Reported execution time: 0 ms
- No `COLLSCAN`
- No additional `SORT` stage

Incident query:

- Index: `monitorId_1_startedAt_-1`
- Stages: `IXSCAN` -> `FETCH` -> `LIMIT`
- `executionSuccess`: `true`
- Documents returned: 3
- Documents examined: 3
- Index keys examined: 3
- Reported execution time: 0 ms
- No `COLLSCAN`
- No additional `SORT` stage

These results confirm index utilization for the tested queries and dataset.
The dataset contained only three matching records per query, so these results
are not production-scale benchmarks.

### Critical Evaluation

- MongoDB null equality also matches documents where the field is missing.
- The partial unique incident index applies only to documents matching its
  `partialFilterExpression`.
- Mongoose `select()` is not a mongosh method.
- Delete execution plans require the appropriate collection explain syntax.
- A future materialized deadline must include the grace period, not only the
  expected heartbeat timestamp.
- Separate deadline boundary tests were not executed as part of this activity.

### Engineering Decisions

The existing indexes and dynamic deadline calculation remain appropriate for
the MVP.

Potential future improvements were identified:

- A compound `{ userId: 1, createdAt: -1 }` index for monitor listing.
- Status-based indexing where justified by query measurements.
- A materialized `nextDeadlineAt` field.
- A compound `{ status: 1, nextDeadlineAt: 1 }` index.

These improvements should not be implemented without demonstrated need.
Materializing `nextDeadlineAt` introduces an additional consistency
responsibility whenever heartbeat timestamps or monitor interval/grace
configuration change.

The future deadline index requirements and measurement-based approach are
documented in `docs/decisions/ADR-004-worker.md`. The known-limitations
document now notes that the execution-plan observations are small-dataset
checks rather than production-scale benchmarks.

### Outcome

The existing history index design was independently validated against MongoDB
Atlas. No application code changes were required.

The activity resulted only in documentation updates describing the verified
index configuration, query-plan observations and future optimization
constraints.

### Learning

- The compound history indexes support both monitor-specific filtering and
  descending timestamp ordering.
- Prefix fields allow monitor-specific history deletion to use the same
  index shape.
- The TTL index performs asynchronous retention rather than immediate deletion.
- The partial unique index prevents multiple unresolved incidents while
  allowing multiple resolved incidents.
- A small successful explain plan demonstrates index use but does not prove
  production-scale performance.
- A materialized deadline is a consistency design, not only an indexing
  optimization.

### Evidence

The user supplied screenshots corresponding to the Atlas index inspection,
heartbeat query plan, incident query plan and execution statistics. The
screenshots show the observed index names, stages, document counts and key
counts described above. No credentials, private email addresses or heartbeat
tokens were added to this documentation.

---

## Activity 3 — BullMQ and Notification Reliability

### Problem Addressed

Analyze and independently verify the reliability, modularity, failure handling
and delivery semantics of the Redis, BullMQ and Nodemailer notification
subsystem.

### CodeZero Assistance

CodeZero inspected the actual repository and analyzed:

- Event capture and the notification producer.
- Deterministic event and job IDs.
- Producer and consumer Redis connections.
- BullMQ queue configuration.
- Notification worker and channel dispatcher.
- Email handler and SMTP provider.
- Monitor transition integration points.
- Retryable and permanent failures.
- Exponential backoff and retry exhaustion.
- Job retention and deduplication.
- Stalled-job recovery.
- MongoDB-to-Redis consistency limitations.
- Notification ordering.
- Transactional outbox as a future improvement.

### Relevant Source Files

- `backend/src/notifications/producer.ts`
- `backend/src/notifications/events.ts`
- `backend/src/notifications/queue.ts`
- `backend/src/notifications/worker.ts`
- `backend/src/notifications/dispatcher.ts`
- `backend/src/notifications/email/handler.ts`
- `backend/src/notifications/email/smtp.ts`
- `backend/src/notifications/lifecycle.ts`
- `backend/src/controllers/heartbeat.controller.ts`
- `backend/src/workers/monitor.worker.ts`
- `backend/tests/notifications.test.ts`
- `backend/tests/incidents.test.js`
- `docs/decisions/ADR-010-notification-queue.md`
- `docs/decisions/ADR-011-notification-contracts.md`
- `docs/decisions/ADR-012-notification-delivery.md`

### Independent Verification

The notification test file was executed from `backend/`.

First execution:

```powershell
bun test tests/notifications.test.ts
```

Observed result:

- 6 passed
- 1 skipped
- 0 failed
- 49 `expect()` calls
- 900 ms total execution time

The real BullMQ integration test was skipped because `TEST_REDIS_URL` was not
configured.

Second execution:

```powershell
$env:TEST_REDIS_URL="redis://127.0.0.1:6379"
bun test tests/notifications.test.ts
```

Observed result:

- 7 passed
- 0 failed
- 0 skipped
- 58 `expect()` calls
- 1.52 seconds total execution time

The Redis-enabled run exercised duplicate enqueueing, temporary failure,
exponential retry, invalid jobs, retry exhaustion and worker draining. The
tests also verified unavailable SMTP handling, provider detail privacy and
prompt failure when Redis was unavailable.

The database-backed incident integration test executed during Activity 1 also
verified that notification publication failures do not roll back monitoring
changes.

The first and second executions were repeated runs of the same test file.
They are not counted as distinct test cases in the overall summary.

### Critical Evaluation

The following guarantees and limitations are distinct:

1. MongoDB-to-Redis publication is best-effort.
2. Successfully enqueued BullMQ jobs support retries and stalled-job recovery.
3. Notification processing can occur more than once.
4. SMTP delivery is not exactly-once.
5. Bounded retries can terminate without successful delivery.
6. Deterministic job IDs provide deduplication only while the corresponding job
   remains in the queue.
7. Strict notification ordering is not guaranteed.
8. SMTP provider acceptance does not guarantee inbox delivery.

This activity does not claim end-to-end at-least-once notification delivery.
MongoDB success does not guarantee that a Redis job exists, and a successful
SMTP acceptance does not prove inbox placement.

CodeZero identified a newly documented limitation: the producer's two-second
`Promise.race` timeout does not cancel the underlying `queue.add` operation.
Redis can accept a job after the producer reports a publication timeout.
Therefore, a publication failure log does not conclusively prove that the job
was lost, and the publication outcome can be ambiguous.

This finding was evaluated through source inspection. A separate timeout
experiment was not executed.

### Engineering Decisions

The existing implementation remains appropriate for the MVP.

The subsystem separates responsibilities:

- `capture` and `createProducer` create a minimal transition snapshot and
  resolve the verified owner.
- `eventId` and `occurredAt` define deterministic IDs and event timestamps.
- `openQueue` owns producer and consumer Redis connections, job defaults,
  bounded enqueueing and drain behavior.
- `createWorker` validates job identity and dispatches work.
- `createDispatcher` selects a channel handler.
- `emailHandler` validates recipient delivery data and chooses templates.
- `smtpProvider` owns Nodemailer transport and SMTP error classification.
- `lifecycle` composes the runtime and detaches it at shutdown.

Potential future improvements include:

- A transactional outbox for durable event publication. This improves
  MongoDB-to-Redis consistency but requires coordinated writes, a relay,
  retention and recovery rules.
- Longer-lived event deduplication. This improves duplicate suppression after
  current queue retention expires but requires storage and cleanup policy.
- Per-monitor ordered event processing. This can reduce incident/recovery
  reordering but adds sequencing, concurrency and failure-management
  complexity.
- Improved SMTP error classification. This can distinguish more temporary,
  permanent and ambiguous provider failures but requires careful handling of
  provider-specific responses.
- Failed-job inspection and operational tooling. This improves diagnosis and
  recovery but adds interface and access-control requirements.
- Notification delivery observability. This improves alerting and auditability
  but requires metrics, logs and data-retention decisions.
- Managed email providers where appropriate. They can add bounce handling,
  webhooks and delivery status but introduce vendor-specific integration and
  provider constraints.

These improvements were deliberately deferred because they add infrastructure,
operational complexity and consistency responsibilities beyond the current
MVP requirements.

### Outcome

The notification subsystem passed all seven notification tests when Redis was
enabled, including the real BullMQ integration test.

No application code changes were required as a result of this activity.

### Learning

- Deterministic IDs prevent duplicate queue entries while a matching job
  remains in the queue, but they do not make external delivery exactly-once.
- BullMQ retries and stalled-job recovery apply to successfully queued jobs.
- The producer and worker use different Redis connection retry settings for
  their different responsibilities.
- The queue's bounded add deadline improves caller responsiveness but creates
  an ambiguous publication outcome.
- A transactional outbox would address a different failure boundary than
  BullMQ retrying.
- Provider acceptance, worker completion and inbox delivery are separate
  outcomes.

---

## Overall Verification Summary

The following figures represent the selected CodeZero verification activities,
not necessarily the entire project's test suite:

| Activity | Distinct test cases | Assertions |
|---|---:|---:|
| Concurrency and mutex | 1 | 5 |
| Database-backed incident integration | 1 | 99 |
| Notification suite with Redis enabled | 7 | 58 |
| **Total** | **9** | **162** |

Additionally:

- Nine live MongoDB indexes were inspected.
- Two MongoDB query execution plans were verified.
- Three genuine CodeZero activities were completed.

The notification test file was first executed without Redis, where 6 tests
passed and 1 was skipped. The Redis-enabled execution replaced that skipped
case with a passing real BullMQ integration test. It is not counted separately
from the 7-test Redis-enabled suite.

## Overall Reflection

CodeZero helped investigate the existing concurrency, database and notification
architecture by tracing actual source files and identifying the relevant
failure boundaries.

Its findings were independently verified through source inspection,
repository tests, MongoDB Atlas index inspection and query execution plans.
The concurrency explanation concerning a healthy heartbeat's state was
corrected: an ordinary healthy heartbeat preserves healthy status and moves
the overdue deadline forward.

The analysis newly identified two limitations:

- A never-settling operation can retain a process-local per-monitor lock.
- A two-second producer timeout does not cancel the underlying queue add, so
  Redis publication outcome can remain ambiguous.

The existing implementation was retained where those limitations were accepted
MVP trade-offs. Transactional outbox publication, longer-lived deduplication,
ordered event processing and separate notification deployment add complexity,
operational responsibilities and consistency requirements that were not
required by the current scope.

The activities reinforced that concurrency protection, database consistency,
queue retry semantics and external email delivery are separate concerns.
Independent verification is necessary before treating an AI explanation as a
validated engineering conclusion.
