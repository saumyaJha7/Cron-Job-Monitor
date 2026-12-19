# ADR-010 · Queue topology and worker deployment

## Context and requirements

Network delivery can take longer than a heartbeat request. Monitoring must survive dependency failures, preserve per-monitor locking and allow bounded retries, concurrency and recovery of stalled work.

## Developer-approved decision

Use BullMQ on Redis through ioredis. Run one notifications queue and a separate worker loop in the existing backend, with five concurrent jobs by default. Use local Docker Compose and keep MongoDB authoritative.

An in-memory queue saves infrastructure but loses pending work on restart and requires custom retry and stall handling. Redis supports durable work subject to persistence settings and allows a worker to scale independently later. It adds operations, memory planning and [cross-store failure windows](ADR-012-notification-delivery.md). Separate queues would isolate channels and simplify independent rate limits, at the cost of extra resources for one channel. One queue shares capacity across any future channels.

A separate process would isolate crashes and resource use. The shared process simplifies deployment, startup and local debugging but competes for memory and CPU. An API restart interrupts both workers. Do not scale the entire backend horizontally while monitor locks are process-local.

## Implementation choices and failures

[Queue construction](../../backend/src/notifications/queue.ts) uses separate connections so the producer can reject offline work promptly while the consumer reconnects. Disable automatic replay of interrupted commands after a restart test showed a stalled consumer. Worker infrastructure retries use a one-second delay independent of job backoff. The producer's two-second add deadline is bounded but ambiguous because `Promise.race` does not cancel the underlying queue operation; Redis may accept work after the caller reports a timeout. See [ADR-012](ADR-012-notification-delivery.md). [Lifecycle wiring](../../backend/src/notifications/lifecycle.ts) skips initialization when disabled or invalid. [Server shutdown](../../backend/src/index.ts) allows 25 seconds for delivery within 40 seconds total. Closing before first readiness bypasses drain to avoid waiting for an unavailable service.

[Compose](../../compose.yaml) uses a pinned Redis image and loopback exposure. Every-second AOF sync limits local restart loss but a crash can still lose recent writes. Under noeviction, full memory can reject additions. Track the pending backlog separately from final-state retention.

## Revisit and interview questions

Move createWorker and handler registration to a dedicated entry point if API latency or availability calls for isolation. Split queues when channels compete for throughput or need separate quotas.

- Why should a publishing client and a blocking worker use different retry settings?
- What prevents a Redis-backed worker from making monitor transitions safe across API replicas?
- Which metrics would justify an independent deployment?
