# From a missed signal to incident history

The latest heartbeat answers when the endpoint last heard from a job. It cannot say how often the monitor went down or how long it stayed down. An incident describes downtime observed by this service. Neither signal receipt nor absence proves the outcome of a cron run.

## A complete cycle

For an interval of five minutes and grace of two minutes, a first signal at 10:00 changes pending to healthy. No incident exists. At exactly 10:07 the strict deadline has not been exceeded. A scan at 10:07:08 marks the monitor down. That atomic update sets statusChangedAt to 10:07:08. The worker inserts an Incident with the same startedAt, its monitorId and a null resolvedAt.

A signal at 10:15 sets healthy and resolves the open row. The UI reports 7m 52s. Eight seconds of detection delay are excluded. Another healthy signal advances lastPingedAt without changing statusChangedAt. A later timeout creates a separate row. A pending monitor without any signals stays pending.

## Ordering under contention

1. The worker reads an overdue candidate. A heartbeat wins the lock first. The worker's fresh condition now fails, so it skips the transition. Increasing grace can produce the same outcome.
2. Suppose instead that the worker commits down and pauses before inserting the incident. Without coordination a recovery could find nothing to close, leaving a healthy monitor with an open incident. The worker holds the monitor lock through insertion. Recovery must wait, then reads the current monitor and closes only its open row.
3. If a signal arrived at 10:07:07 but its token lookup finished after detection at 10:07:08, history keeps 10:07:07. Recovery uses 10:07:08, yielding zero seconds. An older signal can never lower lastPingedAt.
4. If deletion wins before ingestion enters the lock, revalidation fails with 404. If ingestion wins, deletion follows the receipt write and attempts both cleanups.

## Repair after failed writes

A failed insert does not undo down. A failed resolution does not undo healthy or change a successful POST response. The worker first detects overdue healthy monitors, then deduplicates down IDs and open references. Phase two and pre-transition repair read current state under the lock. Neither fetches resolved history to reconstruct the past.

| Current observation | Repair |
| --- | --- |
| Down without an open row | Open at the transition time or the repair observation when legacy data lacks it. |
| Down with a matching start or unknown transition | Leave the open row alone. |
| Down with a different known start | Close the stale row at the current detection and open the current period. This estimates the lost recovery. |
| Healthy with an open row | Use the latest recovery if applicable, otherwise use observation time. |
| Pending with an open row | Close at observation time to preserve the anomalous record. |
| Missing parent | Skip the orphan. |

All end times are bounded below by the start. A complete failed down/up cycle may be lost when the latest transition replaces the only evidence. Reads may briefly disagree. There is no transaction or distributed lock.

## Owner API and display

`GET /api/monitor/:id/incidents` accepts a session cookie and returns HTTP 200 with at most the newest 50 records in descending start order.

```json
{"success":true,"data":[{"_id":"675123456789012345678901","startedAt":"2026-12-18T10:07:08.000Z","resolvedAt":null}]}
```

Empty history returns an empty data array. Missing authentication yields 401, malformed IDs 400, absent or unowned monitors 404 and unexpected database failures 500.

Monitor details renders local timestamps, a red Ongoing or green Resolved label and elapsed whole seconds split into days, hours, minutes and seconds. [Automatic refresh](automatic-ui-refresh.md) checks incidents after a status or transition timestamp change and periodically catches repairs. Manual refresh requests details and both histories independently. Each history has its own loading, empty and retry states. The incident key is `["monitors", id, "incidents"]`. Deletion clears the monitor prefix and session changes clear the cache. Incidents remain until monitor deletion under normal operation.
