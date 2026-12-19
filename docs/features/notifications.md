# Downtime and recovery emails

An owner can learn about a missed heartbeat without keeping the dashboard open. Incident history remains the authoritative record of detected downtime. The app can miss an email or send it twice. See the [limitations](../KNOWN_LIMITATIONS.md#email-notifications).

## Enable delivery

1. Run `bun install` in backend. Keep the existing MongoDB and Better Auth settings. From the repository root run `docker compose up -d redis`.
2. Copy the notification section of [backend/.env.example](../../backend/.env.example) into the local backend environment. Set the following values using dedicated test credentials first. Never commit secrets.
3. Restart the backend with `bun run dev`. Look for the worker ready message, then run the [controlled verification](../TESTING.md#notification-checks). Readiness only confirms a queue connection. There is no startup SMTP probe.

| Variable | Default or requirement |
| --- | --- |
| NOTIFICATIONS_ENABLED | false. Set true to enable both production and consumption of jobs. Use literal true or false for all flags. |
| REDIS_URL | Required when enabled. Local example `redis://127.0.0.1:6379`. Use `rediss://` with encoded credentials on a private, authenticated production endpoint. |
| NOTIFICATION_WORKER_CONCURRENCY | 5 concurrent jobs, range 1–100. Reduce for provider quotas. |
| NOTIFICATION_MAX_ATTEMPTS | 5 total, range 1–20. |
| NOTIFICATION_BACKOFF_MS | 10000. Positive integer with the last retry delay at most 2147483647 ms. |
| SMTP_HOST, SMTP_USER, SMTP_PASS | Required hostname, dedicated application login and application secret or app password. Avoid personal passwords. |
| SMTP_PORT, SMTP_SECURE, SMTP_REQUIRE_TLS | 587, false, true for required STARTTLS. For implicit TLS use 465 and true for secure. Keep certificate checks enabled. Only local test servers on other ports may use plaintext. |
| SMTP_FROM | Single sender address authorized by the provider. |
| FRONTEND_URL | Trusted HTTPS origin without a path. HTTP allowed on loopback, e.g. `http://localhost:5173`. Links open the authenticated /monitors/:id page. |

Invalid enabled configuration logs a degraded state and leaves monitoring available. Disabled mode needs no Redis or SMTP configuration and does not consume old jobs. Restarting with valid settings can resume jobs already in Redis.

### Local Redis operations

```sh
docker compose up -d redis
docker compose ps redis
docker compose exec redis redis-cli PING
docker compose exec redis redis-cli CONFIG GET appendonly appendfsync maxmemory-policy
docker compose logs --tail 50 redis
docker compose stop redis
docker compose start redis
docker compose restart redis
```

[Compose](../../compose.yaml) pins Redis 7.4.11 Alpine by digest, binds loopback only, health-checks PING and keeps /data in the notifications-data named volume. A stop or restart preserves it. Deleting the volume destroys queued mail and deduplication records. Every-second AOF sync can lose recent acknowledgements on a crash. Protect disk space, backups and access to personal data. Set REDIS_HOST_PORT in the Compose shell to change the published port and match REDIS_URL.

Use dedicated Redis capacity. Allow memory for waiting, active, delayed and retained jobs, overhead and persistence. Monitor memory, disk, oldest waiting age and failure counts. With noeviction, writes can fail under memory pressure. A managed service must support BullMQ's Lua scripts, blocking connections, sorted sets, streams, persistence and noeviction. Check command restrictions, idle limits and connection quotas. Keep Redis private with TLS and authenticated access. Anyone with queue write access could forge a well-formed job. Runtime validation cannot establish provenance.

## Flow and contracts

```mermaid
flowchart LR
  Scan --> Lock[Monitor mutex]
  Heartbeat --> Lock
  Lock --> Mongo[(MongoDB)]
  Lock -->|release with scalar snapshot| Producer
  Producer -->|verified owner| Auth[Better Auth user collection]
  Producer --> Queue[(Redis notifications)]
  Queue --> Worker --> Dispatcher --> Email[Email handler]
  Email --> Templates
  Email --> Provider[EmailProvider] --> SMTP
```

```mermaid
sequenceDiagram
  participant M as Monitor writer
  participant DB as MongoDB
  participant P as Producer
  participant Q as BullMQ
  participant W as Worker and handler
  participant S as SMTP
  M->>DB: Persist conditional status change under lock
  M->>DB: Create incident or resolve open incident
  DB-->>M: Persisted incident
  M->>M: Capture scalar values and release lock
  M->>P: Publish eligible transition
  P->>DB: Read verified owner email
  P->>Q: Add with deterministic ID
  Q-->>P: Acknowledge or reject
  P-->>M: Return even on failure
  Q->>W: Deliver snapshot
  W->>W: Validate envelope and channel data
  W->>S: Submit plain text and HTML
  alt Accepted for intended recipient
    W->>Q: Complete
  else Temporary failure and attempts remain
    W->>Q: Throw for delayed retry
  else Invalid, permanent or exhausted
    W->>Q: Failed state
  end
```

Only a successful healthy → down transition with a newly stored incident generates an incident event. Down → healthy uses the resolved record returned by the atomic update. Its start must match the previous transition timestamp. Missing legacy timestamps, failed incident writes and history-only repairs produce no synthetic events. A first heartbeat and repeated receipts or scans are quiet.

Create and PATCH accept a strict boolean `notificationsEnabled`. Owner-scoped responses include it. Missing fields on older monitors read as true without migration. The checkbox and details show a preference only. Turning it off suppresses future transitions, including recovery. Changes cannot retract an already captured event or queued mail. Turning it on does not replay history. Recipients cannot be set by an API caller.

[Source directory](../../backend/src/notifications) contracts follow the direction of data flow.

| Module | Responsibility |
| --- | --- |
| config.ts, lifecycle.ts | Parse settings, create one provider, registry and queue runtime, install the publisher and own shutdown. |
| events.ts | Define the discriminated event, ISO timestamps and stable ID helpers. |
| producer.ts | Capture primitives, resolve the existing native Better Auth user by ObjectId, require emailVerified exactly true and a valid address, project the snapshot and contain publication failures. |
| queue.ts | Own ioredis clients, default job options and bounded add and close operations. |
| worker.ts | Check name, job ID and envelope, dispatch and translate permanent errors into BullMQ UnrecoverableError. |
| dispatcher.ts | Validate version and metadata. Look up a ChannelHandler by channel in a Map. Pass validated transition and unknown delivery data. |
| email/handler.ts, email/templates.ts | Validate a single recipient, choose a template, flatten subject controls, escape HTML and calculate detected seconds from stored timestamps in UTC. |
| email/smtp.ts | Reuse a Nodemailer transporter, verify intended recipient acceptance and normalize errors. Connection, DNS and greeting timeouts are 5 seconds each. Socket inactivity timeout is 15 seconds. |

Example recovery job named `deliver` with job ID equal to eventId. For an incident, omit incidentResolvedAt and use the start as occurredAt. No owner identifier, heartbeat credential, OAuth data, description or full document is copied. Keep secrets out of monitor names.

```json
{
  "version": 1,
  "eventId": "bbbbbbbbbbbbbbbbbbbbbbbb-recovery-email",
  "occurredAt": "2026-12-19T13:42:00.000Z",
  "transition": {
    "event": "recovery",
    "data": {
      "monitorId": "aaaaaaaaaaaaaaaaaaaaaaaa",
      "incidentId": "bbbbbbbbbbbbbbbbbbbbbbbb",
      "monitorName": "Database Backup",
      "interval": 300,
      "gracePeriod": 60,
      "incidentStartedAt": "2026-12-19T13:30:00.000Z",
      "incidentResolvedAt": "2026-12-19T13:42:00.000Z"
    }
  },
  "channel": "email",
  "channelData": { "to": "owner@example.invalid" }
}
```

## Operating the queue

One notifications queue uses separate producer and consumer clients plus BullMQ's blocking connection. The producer skips offline Redis, disables offline queuing and automatic command replay, limits request retries to one and sets 1500 ms connect and command timeouts. The owner lookup has a 1500 ms driver budget. The 2-second add deadline limits caller waiting. It cannot cancel a command already received by Redis. A timeout leaves the outcome uncertain. Do not blindly resend. No alert write rolls back monitoring. Sequential scans and recovering POSTs await these bounded attempts outside the lock.

The worker uses maxRetriesPerRequest null and reconnects. Interrupted commands are not automatically resent by ioredis. BullMQ resumes fetching. Job attempts run immediately and after additional delays of 10, 20, 40 and 80 seconds by default, subject to scheduling. Temporary failures, ambiguous SMTP rejections, timeouts and unknown errors retry. Invalid jobs, unknown channels, invalid addresses and clear permanent RCPT TO address failures stop early. There is no second delivery retry loop.

Logs distinguish generation, enqueue acknowledgement, processing, provider acceptance, completion and retryable, permanent or exhausted failures. Correlate by job ID, event, incident, monitor, channel and attempt where known. Repeated connection warnings are throttled. SMTP acceptance cannot prove inbox placement. A crash between acceptance and completion can trigger duplicate processing. Incident and recovery can arrive in either order. Use the event timestamps.

Completed records stay up to 7 days or 10000 jobs, failed records up to 30 days or 5000 jobs. Age cleanup is lazy as further jobs finish. Count limits can remove entries earlier. Removed IDs become reusable. Pending and delayed work has no such bound. See [BullMQ connections](https://docs.bullmq.io/guide/connections), [job removal](https://docs.bullmq.io/guide/queues/auto-removal-of-jobs) and [Nodemailer SMTP](https://nodemailer.com/smtp).

SIGINT and SIGTERM stop HTTP intake and monitoring, allow in-flight producers to return, then detach the publisher. The queue and worker close with up to 25 seconds to drain active work. Before first readiness the worker closes immediately. The backend disconnects Redis, closes transport and MongoDB resources, and enforces a 40-second overall deadline.

## Extending delivery

Implement another ChannelHandler with a strict delivery schema, add its channel-specific recipient projection in the producer and register the handler at startup. Use a distinct channel suffix in each ID. Keep monitor writers and worker routing unchanged. For a provider change, implement EmailProvider.send and optional close, normalize errors and inject the adapter into emailHandler in lifecycle.ts. Update provider settings and acceptance tests. No new service is required. See [the decisions](../DESIGN_DECISIONS.md).
