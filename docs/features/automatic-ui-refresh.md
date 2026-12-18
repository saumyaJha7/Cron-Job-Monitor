# Automatic UI refresh

External jobs and the worker write to MongoDB while a user may leave the dashboard open. The browser periodically asks for the latest state through existing REST endpoints. Each short poll returns the current result immediately, even when unchanged. A long poll would hold the request open until a change or timeout.

## What refreshes

| Visible page | Regular read | Additional reads |
| --- | --- | --- |
| Dashboard | Monitor list every 10 seconds | None for metrics. Total, Healthy, Down and Pending are derived from that list. |
| Monitor | Details every 10 seconds | Latest 50 receipts on a changed `lastPingedAt`. Latest 50 incidents on a changed `statusChangedAt` or status. |
| Same monitor | Each history every 60 seconds | Both histories also load on a cold visit. |

```mermaid
flowchart TD
  Page[Visible authenticated page] -->|Dashboard| List[List GET every 10s]
  List --> Summary[Rows and summary]
  Page -->|Monitor| Detail[Detail GET every 10s]
  Detail -->|New heartbeat timestamp| H[Heartbeat history GET]
  Detail -->|New transition timestamp or status| I[Incident history GET]
  Page -->|60s fallback per history| H
  Page -->|60s fallback per history| I
```

## How a change is detected

In [useMonitors.ts](../../frontend/src/hooks/useMonitors.ts), the detail query takes its previous successful value from `["monitors", id]` before fetching. After a successful, uncancelled read it compares nullable ISO strings by value. With no previous record the independent initial queries suffice. A null timestamp becoming a date counts. Each ID has its own baseline. Returning to a cached ID can use its last observation. React renders and Strict Mode effect replays cannot themselves perform a comparison.

The first heartbeat changes both fields. A harmless incident read may return an empty list. Another healthy receipt normally changes only the heartbeat field. A timeout normally prompts only incidents. Recovery prompts both. The client reads the full current snapshot, so edits to configuration also appear.

Each conditional read uses the exact active key ending in `"heartbeats"` or `"incidents"`. A request in progress is shared. If the history's success or error count has advanced during the detail read, a parallel request has already settled and the client skips the extra request. Reads are independent and can straddle a write.

## Why read unchanged histories?

Suppose the worker updates health to Down but fails to insert the incident. The first incident read can be empty. A later scan repairs the row without touching the transition timestamp. The next fallback read can pick it up. The same reasoning applies to delayed receipt insertion, equal timestamps and asynchronous TTL expiry. A read cannot recreate permanently missing history.

TanStack Query schedules intervals while each query has an enabled observer. Other reads can restart its interval. Sixty seconds is a target cadence. Throttling, outages and inactive tabs can extend the delay.

## Lifecycle and controls

- The hooks override focus and reconnect with `"always"`. In TanStack Query 5.108.8, `true` still checks freshness against the existing 30-second stale time. Returning to a visible tab or reconnecting requests active data even during that fresh period. Normal navigation can reuse fresh data.
- Hidden tabs skip interval polling. Other events, including mutation invalidation, may still initiate requests. Leaving a route removes its observers. All four reads consume the query signal through fetch.
- Each authenticated workspace owns a query client keyed by user ID. Signing out or switching users unmounts the workspace, which clears that client after removing its observers. A primary 401 rechecks Better Auth so the existing route guard can return an expired session to sign-in. Deletion removes the detail prefix. Permanent client errors stop interval retries and hide affected values.
- **Refresh** on the dashboard requests the list. On details it requests all three resources concurrently, even with unchanged timestamps, and marks only the list stale for the next visit. Overlapping refreshes join active reads.
- Initial loads use skeletons. Background work leaves mounted data, scroll containers and open forms in place. The manual button spins only after a click. A transient failure gets one retry, then a quiet warning beside the affected data. The next successful read clears that warning.
- **Last updated at** uses the primary list or detail query's successful `dataUpdatedAt`, displayed in browser-local time. It can advance on an unchanged result. It stays fixed after failure. History sections can be older. Heartbeats, transitions, monitor modifications and worker scans have separate timing.

See the [decision and estimates](../decisions/ADR-009-ui-synchronization-strategy.md), [verification steps](../TESTING.md#automatic-ui-refresh) and [limitations](../KNOWN_LIMITATIONS.md#automatic-refresh).
