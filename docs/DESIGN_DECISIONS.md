# Design Decisions

## Decision: Centralized MongoDB Connection

**Problem:** Maintaining independent native MongoDB and Mongoose connections introduces separate `MongoClient` instances and connection pools.

**Alternatives considered:**

1. Maintain separate database connections for Better Auth and application models.
2. Use a centralized Mongoose connection and share its underlying native MongoDB client with Better Auth.

**Chosen approach:** Approach 2.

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
