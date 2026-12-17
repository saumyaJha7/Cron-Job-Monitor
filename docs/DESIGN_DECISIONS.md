# Design Decisions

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
