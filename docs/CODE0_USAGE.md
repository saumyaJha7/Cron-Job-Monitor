# Code0 / AI-Assisted Development Usage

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
