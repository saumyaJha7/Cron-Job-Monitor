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

Run one backend instance. The in-memory lock cannot coordinate other writers. An operation that never settles can retain its per-monitor lock and block later operations for that monitor because the queue has no timeout or cancellation. Backend outages stop scanning. MongoDB must allow index creation. Conflicting open incidents can block startup. The computed deadline and sequential scans cost more as monitor counts grow. A materialized deadline would require consistent updates whenever heartbeat timestamps or interval/grace configuration changes. Shutdown has a 40-second forced-exit limit.

## Email notifications

These [MVP decisions](decisions/ADR-012-notification-delivery.md) favor monitoring availability.

- MongoDB and Redis writes are separate. An incident write error, failed account lookup, crash or unavailable Redis can permanently lose an alert. Repair of incident history does not replay it.
- The producer's two-second queue-add deadline uses a `Promise.race` and does not cancel the underlying Redis operation. Redis may accept a job after the producer reports a timeout, so a publication failure log does not prove that the job was lost. This publication outcome is ambiguous. The limitation was identified through source inspection, not a separate timeout experiment.
- Processing may repeat. There is no exactly-once delivery. A retry may deliver a duplicate or arrive after a recovery. SMTP acceptance gives no guarantee of inbox delivery.
- Incident and recovery publication occurs outside the per-monitor mutex. A later operation can enqueue recovery before an earlier incident publication completes, so notification jobs can arrive out of order. Moving enqueueing inside the mutex would reduce this ordering window but would not guarantee SMTP delivery order because workers and retries remain asynchronous.
- Redis persistence and storage health determine durability. Eviction or data loss can remove jobs. Retention limits discard failed jobs and do not cap the pending or delayed backlog during outages.
- Snapshots contain an address that may become stale. Queued mail can arrive after an account change, preference change or monitor deletion. Enabling a preference does not backfill events.
- A leaked heartbeat token can influence recovery. Rapid transitions can generate excessive mail. There is no grouping or cooldown. Consider per-owner limits and grouping before high-volume use.
- Only verified owners receive emails. There are no custom recipients, delivery history UI or independently deployed notification workers. A slow provider shares process resources with the API. Sequential bounded publication can extend scans during many simultaneous outages.

## Deferred scope and production options

Server push, pagination and analytics are deferred. Before scaling, measure scan times, consider indexed deadlines, coordinate writers across replicas, persist transitions durably and audit cleanup. Review retention and migration policies before enabling long-term reporting.

- History query execution plans were verified against a small Atlas dataset with three matching records. They confirm index use for the tested queries but are not production-scale benchmarks. Additional monitor-listing or status indexes should be added only after query measurements demonstrate a need.
