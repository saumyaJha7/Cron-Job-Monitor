# Interview Preparation Guide

Concise technical walkthrough grounded strictly in the actual **Cron Job Monitor** codebase.

## 1. Subsystem overview

| Subsystem | Problem solved | Key files |
|---|---|---|
| Auth & ownership | OAuth login, sessions, tenant isolation | `backend/src/config/auth.ts`, `backend/src/config/db.ts`, `backend/src/middleware/auth.ts` |
| Monitor CRUD | Manage job expectations and secret heartbeat URLs | `backend/src/controllers/monitor.controller.ts`, `backend/src/validators/monitor.validator.ts`, `backend/src/models/monitor.model.ts` |
| Heartbeat ingestion | Record external job signals safely without sessions | `backend/src/controllers/heartbeat.controller.ts`, `backend/src/utils/token.ts` |
| Monitoring worker | Detect missed heartbeats and reconcile incidents | `backend/src/workers/monitor.worker.ts` |
| Per-monitor mutex | Serialize writes per monitor within one process | `backend/src/utils/monitor-lock.ts` |
| Incident service | Create, resolve, and repair outage periods | `backend/src/services/incident.service.ts`, `backend/src/models/incident.model.ts` |
| Heartbeat history | Retain latest 50 signals with 30-day TTL | `backend/src/models/heartbeat.model.ts` |
| Notifications | Async email alerts decoupled from monitoring | `backend/src/notifications/*` |
| Frontend UI & polling | Responsive dark dashboard with automatic refresh | `frontend/src/hooks/useMonitors.ts`, `frontend/src/App.tsx`, `frontend/src/pages/*` |

## 2. Core technical questions and grounded answers

### 1. Why store monitor status instead of always deriving it?
Storing `status` (`pending`, `healthy`, `down`) alongside `statusChangedAt` gives fast list/detail reads, lets the system detect exact transitions (`healthy -> down`, `down -> healthy`) to open/close incidents, and triggers notifications only once per real transition.

### 2. Why is the background monitoring worker necessary?
External cron jobs stop sending requests when they fail—silence generates no HTTP event. A recursive `setTimeout` worker (default 10s delay after completion) evaluates overdue `healthy` monitors and transitions them to `down`.

### 3. Why use a grace period?
Scheduled jobs have jitter (slow startup, network latency, varying runtime). Adding `gracePeriod` seconds after `interval` prevents false downtime alerts when a job finishes slightly late.

### 4. Why use a strict greater-than deadline comparison?
`currentTime > lastPingedAt + (interval + gracePeriod) * 1000`. A heartbeat arriving at the exact deadline (`10:06:00`) is still on time; only `10:06:01` and later is overdue.

### 5. Why use `$max` for heartbeat timestamps?
If two concurrent heartbeat requests arrive out of order (e.g., request 1 captures `receivedAt` earlier than request 2, but acquires the lock second), MongoDB's `$max` guarantees `lastPingedAt` never moves backward.

### 6. Why separate heartbeat and incident collections?
Heartbeats are high-volume point events with a 30-day TTL; incidents are low-volume stateful intervals (`startedAt`, nullable `resolvedAt`) kept until monitor deletion with a partial unique index. Separating them keeps TTL expiration from deleting incident history and keeps queries small and indexed.

### 7. Why use a compound index for heartbeat history?
`{ monitorId: 1, receivedAt: -1 }` matches `Heartbeat.find({ monitorId }).sort({ receivedAt: -1 }).limit(50)` directly without an in-memory sort.

### 8. How does the MongoDB TTL index work?
`{ receivedAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 }` tells MongoDB's background TTL monitor to asynchronously delete documents 30 days after `receivedAt`. Deletion is **not** exact to the second; expired documents can briefly remain visible.

### 9. Why use a partial unique index for unresolved incidents?
`{ monitorId: 1 }, { unique: true, partialFilterExpression: { resolvedAt: null } }` lets MongoDB enforce **at most one open incident per monitor** while allowing unlimited resolved incidents (`resolvedAt != null`) and independent monitors.

### 10. What race condition does the per-monitor mutex prevent?
Without it, the worker can transition a monitor to `down`, and before `Incident.create()` completes, a recovery heartbeat can mark it `healthy` and find no open incident to resolve—leaving a permanent orphan open incident after the worker inserts it.

### 11. Why is an in-memory mutex sufficient for the current deployment?
The MVP explicitly deploys as a **single Node/Bun backend process**. A FIFO promise queue per normalized `monitorId` (`tails` Map) serializes writes for one monitor while letting different monitors run concurrently. It does **not** coordinate across multiple processes/containers.

### 12. What happens if incident persistence fails?
Monitor state stays authoritative. If `Incident.create()` fails after marking `down`, the monitor stays `down` and phase 2 reconciliation creates the missing incident using `statusChangedAt`. If `resolveIncident()` fails after marking `healthy`, the heartbeat still returns `200` and reconciliation later resolves the open incident.

### 13. What does eventual consistency mean in this application?
Because monitor updates and secondary writes (heartbeats, incidents, Redis enqueue) are not wrapped in multi-document transactions, history or notifications can briefly lag behind `Monitor.status`. Phase 2 of the worker repairs incident state on subsequent scans.

### 14. Why store `statusChangedAt`?
`updatedAt` changes on edits (like renaming a monitor), and `lastPingedAt` changes on every healthy heartbeat. `statusChangedAt` changes **only** on real status transitions, preserving the exact detection/recovery timestamp needed for incident creation, reconciliation, and notification matching.

### 15. Why use Redis and BullMQ?
SMTP delivery is slow and unreliable. Offloading emails to BullMQ lets heartbeat/worker paths return quickly after a bounded enqueue attempt, provides automatic retries with exponential backoff, and isolates SMTP failures from core monitoring.

### 16. Why use snapshot-based notification jobs?
The job carries all required event facts and the verified owner's email address (`channelData: { to }`), so the notification worker never queries MongoDB during delivery or retries. Trade-off: queued jobs may reflect slightly stale preferences/emails if changed before delivery.

### 17. Why use a channel-handler registry?
`createDispatcher(new Map([["email", handler]]))` routes by `job.channel`. Adding another channel (e.g., Slack) requires adding a recipient projection, schema-validated handler, and startup registration—without changing monitor transition code or worker routing.

### 18. Why isolate Nodemailer behind a provider interface?
`emailHandler` depends only on `EmailProvider` (`send`, optional `close`). Tests inject mock providers without Redis/SMTP, and replacing Nodemailer with SES SDK or Resend only touches the adapter wired in `lifecycle.ts`.

### 19. Why prefer at-least-once processing?
Dropping uncertain attempts after a network timeout or crash could silently lose downtime alerts. Retrying uncertain jobs favors delivery over suppressing alerts.

### 20. Why can duplicate emails still occur?
Deterministic job IDs (`<incidentId>-<event>-email`) prevent duplicate enqueueing while jobs remain retained (7d/10k completed, 30d/5k failed). However, if the worker crashes after SMTP accepts a message and before BullMQ marks the job complete, BullMQ retries the job and SMTP sends it again.

### 21. Why does BullMQ not solve MongoDB–Redis consistency?
BullMQ only guarantees durability and retries **after** Redis acknowledges the enqueue. If MongoDB commits a transition and Redis is offline or the process crashes before enqueueing, the event is lost (reconciliation intentionally does not replay notifications).

### 22. How would a transactional outbox improve reliability?
The state transition and an outbox event row would be committed atomically in a single MongoDB transaction. A separate relay process would poll/tail the outbox and enqueue into BullMQ, closing the MongoDB–Redis gap and enabling replay.

### 23. Why use exponential backoff?
Immediate retries can overwhelm a recovering SMTP server. Default settings use 5 attempts with delays of 10s, 20s, 40s, and 80s between attempts, giving transient outages time to recover.

### 24. Why use different Redis connection behavior for producers and workers?
- **Producer** (`enableOfflineQueue: false`, `maxRetriesPerRequest: 1`, 1.5s connect/command timeout, 2s `bounded()` wrapper): fails fast so heartbeats and monitoring scans never stall when Redis is down.
- **Consumer/Worker** (`maxRetriesPerRequest: null`, `autoResendUnfulfilledCommands: false`): required by BullMQ's blocking commands and reconnects cleanly after Redis restarts.

### 25. Why use polling instead of WebSockets or SSE?
Short polling (10s for visible active view, 60s history fallback, paused in background tabs) is stateless, works cleanly through standard HTTP proxies/load balancers, needs zero connection management, and matches the 10s worker cadence for an MVP.

### 26. How would the system evolve for multiple backend instances?
1. Replace the in-memory `monitor-lock.ts` with distributed coordination (e.g., MongoDB conditional leases or Redis locks) or run the monitoring worker as a dedicated singleton.
2. Add a transactional outbox if missed notifications become unacceptable.
3. Index a stored `nextCheckAt` deadline field instead of scanning healthy monitors with `$expr`.
4. Split the BullMQ consumer into its own worker service so slow SMTP traffic cannot compete with API CPU/memory.
5. Add rate limiting and reverse-proxy log redaction for `/api/heartbeat/*`.
