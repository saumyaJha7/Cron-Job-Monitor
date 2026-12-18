# Known limitations

## Intentional MVP trade-offs

- Each history view shows the latest 50 rows. Durations are snapshots. There is no history pagination.
- Pending monitors never time out. An outage that ends between successful scans can go undetected. The strict deadline, scan delay and processing time affect detection.
- Heartbeat storage is best-effort with asynchronous 30-day expiry. Incident data can grow without bound on a long-lived monitor.

## Automatic refresh

- Updates are near real-time. Worker detection and frontend polling delays can accumulate. Several transitions between reads can appear as a single change or go unseen in the current status.
- Unchanged responses still cost bandwidth and database reads. Traffic grows with active users and visible tabs. Consider SSE when measured request costs or freshness needs justify persistent connections.
- Timestamp comparisons miss independent history writes, repairs, identical timestamps and expiration. The 60-second fallback supports eventual refresh without a guaranteed deadline. A missing write that is never repaired stays missing.
- Hidden tabs skip periodic reads. Browser throttling, network loss and backend failures can leave cached data stale. Returning to the tab or reconnecting prompts a new read. See [synchronization behavior](features/automatic-ui-refresh.md).

## Correctness limits

- A receipt verifies a signal only. Detected downtime excludes time before observation. Browser and backend clock differences affect ongoing durations.
- A process failure can split monitor and history writes. Repair can estimate a missing timestamp or close an older row late. It cannot reconstruct multiple lost transitions. Independent reads can see intermediate states.
- Failed deletion cleanup can leave orphaned receipts until expiry and incidents indefinitely. Open orphans add lookup work. The owner API requires a surviving parent.

## Infrastructure

Run one backend instance. The in-memory lock cannot coordinate other writers. Backend outages stop scanning. MongoDB must allow index creation. Conflicting open incidents can block startup. The computed deadline and sequential scans cost more as monitor counts grow. Shutdown has a ten-second forced-exit limit.

## Deferred scope and production options

Alerts, server push, pagination and analytics are deferred. Before scaling, measure scan times, consider indexed deadlines, coordinate writers across replicas, persist transitions durably and audit cleanup. Review retention and migration policies before enabling long-term reporting.
