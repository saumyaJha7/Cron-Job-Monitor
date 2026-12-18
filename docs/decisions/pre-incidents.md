# Earlier design decisions

Historical snapshot through heartbeat history. The [current index](../DESIGN_DECISIONS.md) takes precedence. The bulk update, single token write, uncoordinated deletion, and statements that incidents are deferred are superseded. The shared database connection at the end was already superseded by independent clients.

## Decision: Independent Database Connections

**Status:** Active (Supersedes [Centralized MongoDB Connection](#decision-centralized-mongodb-connection-superseded))

**Problem:**

We need to support Better Auth's native MongoDB adapter and Mongoose-based application models without introducing unnecessary dependencies between them.

**Alternatives considered:**

1. Independent native MongoDB and Mongoose connections.
2. Centralized Mongoose connection with a shared underlying `MongoClient`.

**Previous decision:**

Centralized Mongoose connection.

**Revised decision:**

Independent native MongoDB and Mongoose connections.

**Reasons:**

- Reduced initialization coupling.
- Independent connection management.
- Standard Better Auth integration.
- Clear separation of responsibilities.
- Simpler authentication configuration.
- Suitable for the current MVP requirements.

**Accepted trade-offs and limitations:**

- Two `MongoClient` instances.
- Two independent connection pools.
- Additional database connections and resource consumption.
- Separate connection lifecycle management.
- Both components still depend on the same underlying MongoDB database.
- Independent connections do not provide complete failure isolation.

**Future scope:**

Revisit shared connection management or tune individual connection pools if resource consumption or database connection limits become significant.

---

## Decision: Fixed interval-based monitoring

**Chosen approach:** Store the expected heartbeat interval and grace period as integer values in seconds.

**Reason:** Simple configuration, validation and deadline calculations.

**Known limitations:** Does not support complex calendar-based schedules, cron expressions or timezone-specific execution schedules.

**Future scope:** Support cron expressions, timezones and calendar-based scheduling.

---

## Decision: Persist monitor status

**Chosen approach:** Store the current status in MongoDB.

**Reason:** Simplifies dashboard queries, state transitions and notification handling.

**Known limitations:** Status may temporarily become stale between monitoring worker scans or when the monitoring worker is unavailable.

**Future scope:** More reliable monitoring workers and improved state consistency.

---

## Decision: Secret token-based heartbeat identification

**Chosen approach:** Associate each monitor with a unique secret token.

**Reason:** External cron jobs can send heartbeats without requiring an authenticated user session.

**Known limitations:** Anyone possessing the secret token can submit heartbeats for the associated monitor. A heartbeat alone does not independently prove that the external job executed successfully.

**Future scope:** Token rotation, signed heartbeat requests and replay protection.

---

## Decision: Zod and Mongoose validation

**Chosen approach:** Use Zod at the API boundary and Mongoose at the database model layer.

**Reason:** Clear request contracts, useful validation errors and database-level data constraints.

**Accepted trade-off:** Some validation rules are duplicated and must remain consistent.

---

## Decision: Ownership-scoped database queries

**Chosen approach:** Include the authenticated `userId` directly in monitor database queries.

**Reason:** Combines resource access and authorization in a single database operation and prevents unauthorized monitor access.

**Additional behaviour:** Return `404` for both nonexistent and unauthorized monitors to avoid revealing resource existence.

---

## Decision: Cryptographically secure heartbeat tokens

**Chosen approach:** Generate tokens using `crypto.randomBytes(32)` and enforce uniqueness using a MongoDB unique index.

**Reason:** Simple, secure identification and authorization for external heartbeat requests.

**Known limitation:** Anyone possessing the secret heartbeat URL can submit heartbeats for that monitor. Tokens are stored in retrievable form so owners can access their URLs.

**Future scope:** Token rotation, encrypted secret storage, signed requests and replay protection.

---

## Decision: Configuration updates do not recalculate health

**Chosen approach:** CRUD controllers update configuration only. The monitoring worker handles health evaluation.

**Reason:** Separation of responsibilities and avoidance of duplicated monitoring logic.

**Known limitation:** Status may temporarily become stale after configuration changes.

**Future scope:** Immediate health reevaluation or event-driven monitoring.

---

## Decision: Hard deletion

**Chosen approach:** Permanently delete monitor documents.

**Reason:** Simpler implementation and no current recovery requirement.

**Known limitation:** Accidentally deleted monitors cannot be recovered through the application.

**Future scope:** Soft deletion, recovery, audit history and retention policies.

---

## Decision: Unpaginated monitor listing

**Chosen approach:** Return all monitors belonging to the authenticated user.

**Reason:** Sufficient for the expected small number of monitors per user in our MVP.

**Known limitation:** Large monitor collections may increase response sizes and query costs.

**Future scope:** Pagination, search, filtering and custom sorting.

---

## Decision: TanStack Query for server state

**Chosen approach:** Use TanStack Query for monitor fetching, caching and mutations.

**Reason:** Avoid manually managing loading, error, caching and synchronization logic across components.

**Trade-off:** Additional dependency and query lifecycle concepts.

---

## Decision: Query invalidation instead of optimistic updates

**Chosen approach:** Invalidate affected queries after successful mutations.

**Reason:** Simpler implementation and consistency with the actual backend state.

**Known limitation:** Additional network requests and potentially slower perceived updates.

**Future scope:** Optimistic updates where beneficial.

---

## Decision: React Hook Form and Zod

**Chosen approach:** Use React Hook Form for form state and Zod for frontend validation.

**Reason:** Declarative validation, reusable form components and maintainable form logic.

**Trade-off:** Frontend and backend validation rules must remain consistent.

---

## Decision: Responsive table and card layouts

**Chosen approach:** Display a monitor table on desktop and monitor cards on mobile.

**Reason:** Tables provide better information density on larger screens, while cards provide better readability on smaller screens.

**Trade-off:** Two presentation components must be maintained.

---

## Decision: Dialog-based CRUD operations

**Chosen approach:** Use dialogs for create, edit and delete operations.

**Reason:** Avoid unnecessary page navigation for simple CRUD operations.

**Known limitation:** Dialogs may become unsuitable if forms grow significantly more complex.

---

## Decision: Frontend-derived summary counts

**Chosen approach:** Calculate summary counts from the existing monitor list response.

**Reason:** Avoid unnecessary API endpoints and additional database queries.

**Known limitation:** This assumes the complete monitor list is available.

**Future scope:** Server-side aggregation when pagination is introduced.

---

## Decision: Backend-owned monitor status

**Chosen approach:** Display monitor status exactly as returned by the backend.

**Reason:** Avoid duplicating monitoring business logic across the frontend and backend.

**Known limitation:** The UI may temporarily display stale status until data is refreshed.

**Future scope:** Polling or real-time updates after the monitoring engine is implemented.

---

## Decision: POST-only heartbeat ingestion

**Chosen approach:** Accept heartbeat requests through `POST`.

**Reason:** Heartbeats modify application state. `POST` provides appropriate HTTP semantics and reduces accidental requests from browsers and link scanners.

**Trade-off:** Slightly more integration effort than opening a `GET` URL.

---

## Decision: Secret token-based authentication (heartbeat ingestion)

**Chosen approach:** Authenticate external cron jobs using the secret token embedded in the heartbeat URL.

**Reason:** External scheduled jobs do not have authenticated user sessions.

**Known limitation:** Anyone possessing the URL can submit heartbeats. Rate limiting is not implemented in this MVP phase, and reverse proxies/hosting infrastructure logs must redact URLs separately.

**Future scope:** Token rotation, rate limiting, signed requests and alternative credential mechanisms.

---

## Decision: Atomic heartbeat updates

**Chosen approach:** Use `findOneAndUpdate` with `$max` for `lastPingedAt` and `$set` for `status`.

**Reason:** Update the monitor in one atomic database operation and prevent timestamp regression from concurrent heartbeat requests.

**Known limitation:** Coordination with the future monitoring worker still requires careful conditional updates.

---

## Decision: Separate ingestion and timeout detection

**Chosen approach:** Heartbeat ingestion marks monitors `healthy`. The background worker detects missed heartbeats.

**Reason:** Missing heartbeats cannot be detected reliably by a request-driven controller because failed jobs may never send another request.

**Known limitation:** Downtime detection is unavailable until the worker is implemented.

---

## Decision: Accept early, late and repeated heartbeats

**Chosen approach:** Accept every valid heartbeat.

**Reason:** Jobs may run early, execute manually or retry requests.

**Known limitation:** No duplicate detection, rate limiting or minimum request interval.

**Future scope:** Rate limiting, idempotency and execution metadata.

---

## Decision: Server-generated timestamps

**Chosen approach:** Generate heartbeat timestamps on the backend.

**Reason:** Avoid relying on potentially incorrect or manipulated client clocks.

**Known limitation:** Network delays can cause the recorded heartbeat time to differ from the actual job completion time.

---

## Decision: Manual frontend refresh

**Chosen approach:** Use existing TanStack Query fetching and manual refresh.

**Reason:** Avoid introducing real-time infrastructure before implementing the core monitoring engine.

**Known limitation:** The UI may temporarily display stale monitor information.

**Future scope:** Automatic polling or real-time updates.

---

## Decision: In-process monitoring worker

**Chosen approach:** Run the worker inside the same backend process as Express.

**Reason:** Simple deployment, shared database connection and minimal infrastructure.

**Trade-off:** Monitoring stops when the backend process stops.

**Future scope:** Dedicated worker processes, independent scaling and distributed coordination.

---

## Decision: Database-side timeout evaluation

**Chosen approach:** Use MongoDB `$expr` with `updateMany`.

**Reason:** Avoid transferring all healthy monitors into Node.js/Bun and issuing individual update requests.

**Trade-off:** MongoDB must calculate deadlines for candidate documents during every scan.

**Future scope:** Store and index a `nextDeadlineAt` field if monitoring volume requires it.

---

## Decision: Atomic conditional updates

**Chosen approach:** Include the complete timeout condition (`status: "healthy"`, `lastPingedAt: { $ne: null }`, `$expr` deadline check) inside the database update filter.

**Reason:** Prevent stale application-side decisions and reduce concurrency-related inconsistencies.

**Trade-off:** The query is more complex than a basic find-and-update loop.

---

## Decision: Recursive `setTimeout`

**Chosen approach:** Schedule the next scan after the current scan completes.

**Reason:** Prevent overlapping asynchronous scans without additional dependencies.

**Trade-off:** The worker does not maintain an exact fixed execution cadence.

---

## Decision: Configurable 10-second scan delay

**Chosen approach:** Use `MONITOR_CHECK_INTERVAL_MS` with a default of `10000`.

**Reason:** Balance detection responsiveness and database workload.

**Trade-off:** Downtime detection is not instantaneous and may take longer during slow queries or database failures.

---

## Decision: Healthy monitors only

**Chosen approach:** Only evaluate monitors currently marked `healthy`.

**Reason:** `pending` monitors have not been integrated yet, and `down` monitors have already been identified as overdue.

**Trade-off:** A monitor that never receives its first heartbeat remains `pending` indefinitely.

---

## Decision: Separate recovery responsibility

**Chosen approach:** The heartbeat controller handles `down`-to-`healthy` recovery.

**Reason:** A valid heartbeat is the direct signal that the external job has reported successful execution.

**Trade-off:** Recovery does not independently verify the actual execution of the external job.

---

## Decision: Single backend instance

**Chosen approach:** Run one backend instance for the MVP.

**Reason:** Avoid unnecessary distributed scheduling infrastructure.

**Trade-off:** Multiple replicas would run redundant monitoring scans unless additional coordination is introduced.

---

## Decision: Manual frontend refresh (Worker Phase)

**Chosen approach:** Continue using existing TanStack Query refetching.

**Reason:** Prioritize core monitoring correctness before introducing real-time UI updates.

**Trade-off:** The displayed monitor status may temporarily be stale.

---

## Decision: Separate heartbeat and incident collections

Heartbeats mark instants. Incidents span downtime periods and can gain a resolution time. A shared collection with an `isIncident` flag or `type` field would mix schemas. A unified append-only event log would require reconstructing periods from transitions. Separate collections let each workload evolve its own schema, indexes and retention as volumes and access patterns differ. Incident storage is deferred. A future activity timeline would need to merge both sources.

## Decision: Store only the monitor reference

Copying `userId` onto every receipt would save a lookup but duplicate ownership and risk stale permissions. Store `monitorId` and check the monitor against the session user before reading events. This additional lookup also blocks access to orphaned records. Revisit denormalization only if measurements justify maintaining ownership copies.

## Decision: Disable heartbeat timestamps

Immutable events need one server time. Use the monitor update's timestamp as `receivedAt` and disable Mongoose timestamps to avoid redundant `createdAt` and `updatedAt` fields. This saves space but leaves no separate persistence time. Add latency metrics if write delays become important.

## Decision: Index by monitor and descending receipt time

Separate indexes might require sorting every matching receipt. With `{ monitorId: 1, receivedAt: -1 }`, equality on the first key locates one monitor's entries in descending time order. The leading prefix supports monitor-only deletion queries, making a standalone `monitorId` index redundant. The compound index costs storage and work per insert. Review query plans if future filters change access patterns.

## Decision: Expire heartbeats after 30 days

Indefinite retention allows unbounded growth and a custom cleanup worker adds scheduling and failure handling. MongoDB TTL requires a single-field index, so `{ receivedAt: 1 }` with `expireAfterSeconds: 2592000` is separate from the compound read index. Expiration runs asynchronously and records may remain past the cutoff. Older data is lost after removal. Future reporting could retain daily aggregates before expiration.

## Decision: Explicit cascade deletion

MongoDB references do not cascade deletes. Relying only on TTL would keep unneeded data for weeks. After an owner-scoped deletion succeeds, explicitly delete that monitor's receipts. Transactions add coordination overhead for secondary data. Log cleanup failures and preserve deletion success. Partial failure or a concurrent insert after cleanup can leave temporary orphans until TTL removes them. Coordinate ingestion and deletion transactionally if immediate erasure becomes necessary.

## Decision: Update monitor state before recording history

Writing history first could record a signal whose monitor update fails or let a history outage prevent recovery. A transaction could also make health depend on history availability. Apply the atomic monitor update first and attempt one insert. Return 200 even if insertion fails because the monitor already accepted the heartbeat. This permits gaps and adds insert latency. If completeness becomes essential, evaluate transactions or durable event processing.

## Decision: Return the latest 50 heartbeats

Fetching all retained signals would make payload size and rendering cost depend on job frequency. The latest 50 show recent cadence and repeated signals with a bounded response. Older retained events are inaccessible from this view. Defer pagination until users need deeper investigation and consider aggregates for historical analytics.

## Decision: Label signals as received

A valid signal can arrive before a job finishes or from another holder of the URL. Calling it “Successful” would imply independent verification. “Received” describes what the server observed and leaves job outcome unknown. A future protocol could report explicit run outcomes separately.

---

## Known Limitations (Accepted MVP Scope)

- Monitoring stops when the backend is offline.
- Database outages delay downtime detection.
- Pending monitors remain pending until their first heartbeat.
- Timeout detection has scheduling and query execution latency.
- The computed deadline expression does not directly benefit from a conventional deadline index.
- Multiple backend replicas would execute redundant scans.
- A long outage followed by a recovery heartbeat before the next successful scan may not be recorded as downtime.
- Heartbeat history is best-effort with 30-day retention. Incident storage is deferred.
- No notifications are sent.
- The frontend requires refetching to display current status.
- Graceful shutdown uses a `10000ms` forced-exit fallback (`process.exit(1)`) if active HTTP requests or database operations hang past the deadline.

---

## Decision: Centralized MongoDB Connection (Superseded)

**Status:** Superseded by [Independent Database Connections](#decision-independent-database-connections)

**Problem:** Maintaining independent native MongoDB and Mongoose connections introduces separate `MongoClient` instances and connection pools.

**Alternatives considered:**

1. Maintain separate database connections for Better Auth and application models.
2. Use a centralized Mongoose connection and share its underlying native MongoDB client with Better Auth.

**Chosen approach (superseded):** Approach 2.

**Reasons:**

- Centralized connection management.
- Shared database connection pool.
- Reduced redundant resource utilization.
- Suitable for our monolithic MERN architecture.
- Clear separation between authentication and application logic.

**Known limitations:**

- Authentication and application workloads share database connection resources.
- Database initialization order becomes important.
- Compatibility between Mongoose's MongoDB driver and Better Auth's adapter must be maintained.
- Database connection failures affect both authentication and application functionality.

**Future scope:**

Separate connection pools or independent services may be considered if workload isolation, independent scaling or operational requirements justify them.
