# Architecture

One Express process serves the API and schedules the monitoring worker. An optional BullMQ worker shares that process. React renders the dashboard and details page. TanStack Query owns server data. Visible pages use [short polling](features/automatic-ui-refresh.md) against the existing owner-scoped GET endpoints.

```mermaid
flowchart LR
  UI[React] -->|session cookie| API[Express]
  API --> Auth[Better Auth]
  Auth -->|native client| DB[(MongoDB)]
  Job[External job] -->|token POST| API
  API -->|monitor writes| Lock[Per-monitor queue]
  Worker[Recursive scan] --> Lock
  Lock --> State[Monitor and history services]
  State -->|Mongoose| DB
  State -->|snapshot after unlock| Producer
  Producer -->|verified owner| DB
  Producer --> Redis[(Redis)]
  Redis --> Delivery[Notification worker]
  Delivery --> Registry[Channel registry] --> Email --> SMTP
  API -->|owner-scoped reads| DB
```

## Identity and ownership

Better Auth handles Google and GitHub callbacks before Express parses JSON. Its native client stores accounts and sessions separately from the Mongoose connection. Protected routers resolve the cookie through requireAuth. The authenticated ID scopes the parent lookup. Zod restricts edits to name, description, interval, grace period and the boolean notificationsEnabled preference. A heartbeat uses possession of the token, without a browser session. Keep that URL out of logs.

## Relationships and transitions

One user owns many monitors. Each Monitor has zero or more Heartbeats and Incidents linked by monitorId. MongoDB references provide neither ownership enforcement nor cascading deletes. Only the monitor stores current health. History reads select public fields after verifying the owner.

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> healthy: First receipt
  healthy --> healthy: Repeated receipt
  healthy --> down: Worker detects timeout and opens incident
  down --> healthy: Recovery closes incident
```

POST captures server time, locates the ID, takes the lock and revalidates the token. It repairs inconsistent history, advances lastPingedAt using a maximum, resolves on recovery and attempts receipt storage. Status changes and their timestamps share one document update.

Startup waits for both connections and incident index initialization. The immediate worker scan selects overdue IDs, rechecks under the same lock and opens incidents after successful transitions. Phase two rechecks the union of down monitors and open incident references. The next timeout starts after completion. Shutdown cancels the next scan and waits for active work before closing clients, with a 40-second process deadline. The [optional notification subsystem](features/notifications.md) gets up to 25 seconds for its own drain after HTTP and scans stop. Redis and SMTP availability do not gate HTTP startup.

See the [incident walkthrough](features/incident-history.md) for ordering and failure examples.

## From database changes to the screen

The browser has a separate schedule from the worker. Every 10 seconds the active page reads either the list, which supplies all dashboard counts, or one detail record. The authenticated detail serializer includes nullable `statusChangedAt` alongside `lastPingedAt`. Changes prompt separate incident and receipt reads. Each history also checks every 60 seconds to catch independent writes and repairs. The client scopes its cache to the authenticated user and keeps the private heartbeat URL out of list entries. See [ADR-009](decisions/ADR-009-ui-synchronization-strategy.md) for request estimates and failure modes.
