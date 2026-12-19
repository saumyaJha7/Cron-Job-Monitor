# ADR-005 · Serialize writes per monitor

## Status

Accepted for the MVP

## Context

Without coordination a recovery can find no open incident between the worker’s state write and insert.

## Requirements and constraints

One backend process, independent monitors, safe failure and no retained idle queues.

## Alternatives considered

- A global lock simplifies ordering but a slow insert delays every monitor.
- Distributed coordination covers replicas but adds lease expiry, failure handling and infrastructure.

## Selected approach

Use a process-local FIFO per normalized ID for scans, repair, ingestion, edits and deletion. Reads and creation do not acquire it.

## Reasoning

The single-instance constraint allows a small promise queue. No existing direct dependency provides a needed advantage over native promises.

## Implementation

Codex chose release promises over chaining operation results so rejection cannot poison successors. Publish a tail before waiting, resolve in finally and delete only if still last. Services require a held lock. Never reacquire recursively. Lookup by token first and revalidate ID and token under lock before the status-conditional write.

See backend/src/utils/monitor-lock.ts and backend/src/controllers/heartbeat.controller.ts.

## Trade-offs

The extra token lookup and reads cost latency but allow worker and HTTP paths to share one key. Locking by token would give the worker a different key.

## Failure scenarios and limitations

A stalled operation blocks its key. Because the lock is a promise queue with no
timeout or cancellation, an operation that never settles can retain the
per-monitor tail and map entry indefinitely. Crashes, external writers and
replicas escape this boundary.

## Future improvements

Use database coordination and idempotent writes before scaling horizontally.

## Interview discussion

What happens if the first waiter deletes the map entry while a second operation is pending?
