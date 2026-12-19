# ADR-012 · Publication, deduplication and retries

## Context and requirements

A verified owner should hear about a persisted incident and its resolution. Redis and SMTP failures must leave heartbeat responses, state changes, incident history and repair intact. Repeated scans and receipts must stay quiet.

## Developer-approved decision

Use best-effort publication after MongoDB writes, deterministic BullMQ IDs and at-least-once processing for successfully queued, retained jobs. Use bounded exponential retries with the failed state for terminal failures. Avoid a second dead-letter queue.

A transactional outbox could record an event alongside the state change and provide reliable replay, but needs coordinated writes, a relay, retention and recovery rules. Accept a gap for this MVP. If MongoDB succeeds and the process crashes or Redis rejects the job, publication may be lost permanently. Retrying a queue job cannot help if no job exists. History reconciliation is intentionally silent.

The status predicate and mutex prevent repeat transitions. The incident ID, event and channel joined by hyphens suppress another job with the same ID while retained. A crash after SMTP acceptance but before completion may cause BullMQ to reclaim stalled work and send mail twice. Exactly-once external delivery would need cooperation beyond the queue. Dropping uncertain attempts could lose messages. Retrying favors delivery. Processing still depends on Redis durability, worker recovery and remaining attempts.

## Implementation choices and failures

The [monitor worker](../../backend/src/workers/monitor.worker.ts) and [heartbeat controller](../../backend/src/controllers/heartbeat.controller.ts) capture the document returned by the [incident service](../../backend/src/services/incident.service.ts). They await publication outside the mutex. This avoids lock contention but admits reordering, even before retries. A later operation can publish a recovery before an earlier incident publication completes. Moving enqueueing inside the mutex would reduce this ordering window but would still not guarantee email delivery order because asynchronous workers and retries can reorder external delivery. A recovering request or subsequent scan candidate can wait through lookup and add deadlines. The driver budget is 1500 ms and add deadline 2000 ms. The add deadline uses `Promise.race`; it does not cancel the underlying queue operation, so Redis may accept a job after the producer reports a timeout and the publication outcome remains ambiguous.

[Worker](../../backend/src/notifications/worker.ts) translates invalid jobs, unsupported channels and definite recipient errors to unrecoverable failures. Treat ambiguous errors as retryable. Immediate retries could overload a recovering provider. Five total attempts use increasing gaps of 10, 20, 40 and 80 seconds. Longer outages can exhaust them. [Queue defaults](../../backend/src/notifications/queue.ts) retain completed jobs for 7 days or 10000 entries and failures for 30 days or 5000 entries. Lazy cleanup, early count-based removal and eventual ID reuse make this a temporary diagnostic and duplicate-prevention mechanism.

## Revisit and interview questions

Prefer a transactional outbox when missed alerts become unacceptable. Evaluate provider-level idempotency for duplicates. Consider per-owner cooldowns if rapid transitions cause fatigue.

- How can a recovery arrive before a downtime alert?
- Which failures can BullMQ replay and which require an outbox?
- Why can a stable job ID still result in two emails?
