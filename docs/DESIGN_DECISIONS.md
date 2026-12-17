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
