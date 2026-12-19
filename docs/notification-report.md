# Notification implementation report

## Reading order

1. [Architecture and integration](ARCHITECTURE.md)
2. [Setup, module contracts, sequence and operations](features/notifications.md)
3. [Design decisions](DESIGN_DECISIONS.md), especially ADR-010 through ADR-012
4. [Testing instructions and evidence](TESTING.md#notification-checks)
5. [Known limitations](KNOWN_LIMITATIONS.md#email-notifications)

## What changed

The existing modular monolith now captures incident and recovery transitions under the monitor mutex. Once the lock is released, the producer resolves the verified owner and attempts bounded publication. A separate loop in the same process validates and delivers snapshots without MongoDB. The user controls a monitor preference in both dialogs and sees it on the details page. No new HTTP endpoint or migration is needed.

New files are marked +. Other listed files changed.

```text
README.md
compose.yaml +
backend/
  .env.example  package.json  bun.lock
  src/
    index.ts
    controllers/heartbeat.controller.ts  controllers/monitor.controller.ts
    models/monitor.model.ts  validators/monitor.validator.ts
    services/incident.service.ts  workers/monitor.worker.ts
    notifications/ +
      config.ts  events.ts  producer.ts  queue.ts  worker.ts
      dispatcher.ts  lifecycle.ts
      email/handler.ts  email/templates.ts  email/smtp.ts
  tests/incidents.test.js  tests/notifications.test.ts +
frontend/src/
  components/monitors/CreateMonitorDialog.tsx
  components/monitors/EditMonitorDialog.tsx
  components/monitors/MonitorForm.tsx
  pages/MonitorDetailsPage.tsx  schemas/monitor.schema.ts  types/monitor.types.ts
docs/
  README.md  ARCHITECTURE.md  DESIGN_DECISIONS.md  TESTING.md  KNOWN_LIMITATIONS.md
  features/notifications.md +   notification-report.md +
  decisions/ADR-010-notification-queue.md +
  decisions/ADR-011-notification-contracts.md +
  decisions/ADR-012-notification-delivery.md +
```

## Deployment choices

Developer-approved defaults include one notifications queue, concurrency five, five attempts with exponential delays starting at ten seconds, seven days or 10000 completed jobs and thirty days or 5000 failures. SMTP uses Nodemailer. The per-monitor preference defaults on, including older records. Applications need a separate delivery configuration.

Independent choices include global off by default, a versioned nested transition envelope, explicit owner lookup projection, strict ISO timestamps, a matching-start guard for recovery, bounded waits after unlocking, an unpooled reusable transporter, connection warning throttling, local Redis 7.4.11 with every-second AOF, a 25-second drain and a 40-second process deadline. Worker reconnect settings reflect a reproduced restart failure. The [configuration table](features/notifications.md#enable-delivery) lists all new variables.

## Verification

- Backend `bun run typecheck` and `bun build src/index.ts --target=bun --packages=external --outfile=$env:TEMP/incident-build.js` passed.
- Backend `bun test` passed 7 with 2 opt-in skips. With RUN_INCIDENT_DB_TESTS=1 and TEST_REDIS_URL=redis://127.0.0.1:36379 the same command passed 9 of 9 with 162 assertions.
- Frontend `bun run lint` and `bun run build --outDir "$env:TEMP/heartbeat-e2e-01a287a8/dark"` passed with the test API origin.
- The controlled Chrome exercise passed again after the Redis changes. A local receiver accepted the two expected multipart messages and no additional mail after opt-out. The user session used simulated GitHub authorization. The [test record](TESTING.md#notification-checks) distinguishes these checks from live provider verification.
- Real external SMTP, inbox delivery and live OAuth success remain unverified. This earlier report did not claim a Code0 interaction. The later genuine CodeZero activities are recorded separately in [CODE0_USAGE.md](CODE0_USAGE.md). For independent review, trace the two persisted transition paths and repeat the Redis restart and SMTP rejection cases.

## Modularity audit

| Question | Result and evidence |
| --- | --- |
| 1. Email tests without Redis? | Yes. Inject a provider directly into emailHandler. |
| 2. Provider replacement independent of monitoring? | Yes. Replace the adapter at startup. |
| 3. Another channel without monitor worker changes? | Yes. Add recipient projection, a validated strategy and registration. |
| 4. Extract worker later? | Yes. Move consumer connection and handler composition to a separate entry point. Queue construction currently starts both roles together. |
| 5. Delivery without MongoDB? | Yes. The job carries event facts and the delivery address. |
| 6. Monitoring without Redis? | Yes. Bounded publication failures do not roll back changes. |
| 7. Monitoring without SMTP? | Yes. Only delivery uses SMTP. |
| 8. One delivery retry policy? | Yes. BullMQ owns job retries. |
| 9. Centralized settings? | Yes. config.ts validates the environment and queue.ts owns job defaults. |
| 10. Directional dependencies? | Yes. Lifecycle composes modules. Notification code imports monitor and incident shapes only as types. No channel imports monitoring runtime code. |
| 11. Credentials excluded? | Yes. Explicit projection and strict schemas omit tokens, user documents and configuration. The recipient address remains personal data. |
| 12. Failure semantics documented? | Yes. ADR-012 covers missed, repeated and reordered events and finite retries. |
| 13. Scope limited? | Yes. One queue, one handler, one provider and no outbox, extra process or delivery history database. |
| 14. Important choices traceable? | Yes. ADR-010 through ADR-012 identify approvals, implementation choices, source files and questions for review. |
