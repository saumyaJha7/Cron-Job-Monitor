# ADR-009 · UI synchronization strategy

Accepted. Updates the polling constraint in [ADR-008](ADR-008-history-ui.md).

## Context and approved requirements

A worker can detect downtime and a job can recover without a browser action. Manual refresh alone leaves a dashboard stale. The MVP needs near-real-time updates, independent history failures, session isolation and low operational complexity. Preserve REST, manual refresh and the existing worker. A scan roughly every ten seconds often finds nothing to change.

## Developer-approved architecture

Use TanStack Query short polling for visible authenticated pages. Read the list or detail every 10 seconds, conditionally read the corresponding history on timestamp changes, and give each history a 60-second fallback. Skip background intervals. Refetch on focus and reconnect. This reuses existing endpoints and query lifecycles with no new transport, timer, dependency or infrastructure.

| Alternative | Assessment |
| --- | --- |
| Long polling | Holding requests until an event or timeout would require waiters, change detection and timeout management on the server. |
| Server-Sent Events | One-way push fits the data flow. Defer the persistent connections, event distribution and reconnect handling until the savings justify them. |
| WebSockets | Bidirectional streams add connection state and operating cost without a continuous client-to-server conversation. |
| Uniform 10-second polling | Simple but repeatedly reads two often unchanged histories. |
| Conditional reads alone | Misses independent writes, expiry and reconciliation. |

## Estimated request volume

Theoretical steady-state budget for one continuously visible details page with unchanged timestamps. Divide 60 seconds by each interval, then multiply by 60 for an hour.

| Strategy | Detail/min | Receipts/min | Incidents/min | Total/min | Total/hour |
| --- | ---: | ---: | ---: | ---: | ---: |
| Uniform | 6 | 6 | 6 | 18 | 1,080 |
| Selected baseline | 6 | 1 | 1 | 8 | 480 |

The baseline reduction is (18 − 8) / 18 ≈ **55.6%**. This is a model. It excludes initial reads, manual refreshes, mutation invalidations, conditional reads, retries, focus and reconnect events. Frequent signals increase history traffic. Scheduling, deduplication and observer lifetimes affect actual counts. The separate dashboard budget is roughly six list reads per minute.

## Independent implementation decisions

| Problem | Choice and rationale | Alternative and cost |
| --- | --- | --- |
| Detect changes once per successful read | Use the previous detail cache entry for that ID, compare ISO values and check status as a safeguard. Skip cold and aborted reads. | A component ref needs explicit reset and effect replay handling. Cache eviction means starting with a fresh baseline. |
| Avoid overlapping history requests | Refetch active exact keys, join in-flight work and skip histories already settled during this detail read. | Broad invalidation can restart requests or update unrelated data. A concurrent response can precede the write, leaving the fallback to catch up. |
| Enforce focus freshness | Keep interval constants and options in the existing hooks. Use `"always"` because `true` respects the 30-second stale window. | Changing global freshness would affect unrelated queries. Frequent tab switching adds reads. |
| Protect cached secrets | Scope the query client to the authenticated user and forward AbortSignals. Recheck the session on primary 401 responses. | Clearing only after rendering a changed identity leaves a window for old data. Leaving the protected workspace now discards its warm cache. |
| Preserve work during polling | Snapshot the edit target, reserve button animation for clicks, and show local primary read time and inline warnings. | Binding defaults to live data resets drafts. Concurrent edits may still conflict. A single primary clock cannot indicate every history's freshness. |
| Expose transitions | Include only the existing nullable `statusChangedAt` in the owner detail serializer shared with creation. | Using `updatedAt` would trigger unrelated history reads on configuration edits. |

## Failure scenarios and future work

Transient failures retain cached values through one retry and later polls. Invalid IDs, missing records and access failures hide affected values and stop interval retries. Separate reads can disagree during ingestion or incident repair. Several transitions may occur between snapshots. A hidden tab, browser throttling or an outage can delay any update. Read the [example sequence](../features/automatic-ui-refresh.md) and [limitations](../KNOWN_LIMITATIONS.md#automatic-refresh).

Measure reads per active tab, database load, response sizes and freshness before changing strategy. Evaluate SSE when idle reads become expensive or the freshness objective requires tighter latency. A push design would still need recovery after missed events.

## Interview questions

1. **Why short polling over long polling?** Existing GETs complete immediately and require no server-side waiting.
2. **Why defer SSE and WebSockets?** Push adds operational state. Only one direction needs updates.
3. **Does every worker scan change data?** No. Healthy monitors may remain within their deadlines.
4. **Why use different intervals?** Current state changes matter quickly. Histories often have no new rows.
5. **Why keep fallback reads?** History can change independently of the monitor.
6. **How does eventual consistency affect the UI?** Down can appear before its incident. Later reads can reveal a repaired row.
7. **Who manages polling?** TanStack Query observers schedule reads, share active requests and stop intervals on unmount.
8. **What happens in an inactive tab?** Periodic checks pause and visibility restoration prompts a read.
9. **How are users isolated?** Separate clients, cancellation and server ownership checks protect each session.
10. **When should we reconsider polling?** When measured load or freshness misses the service target at observed concurrency. There is no universal user threshold.
