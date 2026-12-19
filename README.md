# Cron-Job-Monitor

Visible dashboards and monitor pages [refresh automatically](docs/features/automatic-ui-refresh.md) every 10 seconds.
History refreshes on relevant changes and on a 60-second fallback. Choose **Refresh** to check immediately.
The latest 50 signals appear in local time. **Received** confirms receipt only.
Send the signal after your job succeeds and keep its URL private.

| Endpoint | Behavior |
| --- | --- |
| `POST /api/heartbeat/:secretToken` | Updates health and attempts to save each receipt using server time. Malformed tokens return 400 and unknown tokens return 404. |
| `GET /api/monitor/:id/heartbeats` | Returns `{ "success": true, "data": [] }` for empty history. Otherwise `data` contains up to 50 entries newest first, each with only `_id` and ISO `receivedAt`. Missing sessions return 401, invalid IDs 400, and missing or unowned monitors 404. |
| `GET /api/monitor/:id/incidents` | Owner session required. Returns up to 50 detected periods newest first with `_id`, `startedAt` and nullable `resolvedAt`. |
| `DELETE /api/monitor/:id` | Deletes an owned monitor and attempts to remove its history. |

History starts with new signals. There is no backfill or pagination.
MongoDB expires receipts asynchronously after 30 days. A failed history insert
can leave a gap even when the POST returns 200. Incidents start when the worker detects downtime and normally remain until
monitor deletion. Cleanup is best-effort. Orphaned incidents have no TTL.

## Optional email notifications

Owners can request downtime and recovery emails in the create and edit forms.
The preference defaults to on, including for older monitors. Delivery is disabled globally by default.
To enable it, install backend dependencies with `bun install`, run `docker compose up -d redis`
and follow the [SMTP and Redis setup](docs/features/notifications.md). Use a controlled test mailbox first.
Publication is best effort. Check incident history when an email is missing.

Run one backend instance. Start each project with `bun run dev` after setting
up the environment files. Read the [architecture and testing guide](docs/README.md).

For the completed CodeZero assessment evidence, see
[CodeZero / AI-Assisted Development Usage](docs/CODE0_USAGE.md).
