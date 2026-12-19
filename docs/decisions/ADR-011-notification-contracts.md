# ADR-011 · Snapshot, eligibility and channel strategies

## Context and requirements

A detected outage may resolve before a provider accepts its alert. Messages must describe the original transition. Workers must operate without MongoDB and allow a provider change without touching monitoring. Only the verified owner may receive mail.

## Developer-approved decision

Use a versioned snapshot, an email-first strategy registry and a replaceable Nodemailer SMTP provider. Include plain text and HTML. Store a monitor preference defaulting to true and allow no recipient override.

References alone would keep addresses out of Redis, but every attempt would need database access and could see a renamed or deleted monitor. A snapshot duplicates fields and temporarily stores personal data. It preserves event-time facts even after deletion. A later address change or opt-out cannot recall queued mail. Protect Redis, its volume and backups accordingly.

A worker switch over providers would mix transport policy with queue behavior. The registry lets each handler validate its own delivery data and keeps SMTP out of the dispatcher. SMTP is portable and straightforward for the MVP. Transactional APIs could add detailed delivery status, bounces and webhooks, but require vendor-specific integration. Provider quotas still apply. SMTP acceptance alone cannot tell us where mail landed.

## Implementation choices and failures

[Producer](../../backend/src/notifications/producer.ts) copies primitives under the lock and projects email and verification from Better Auth's native user collection after release. It skips missing and unverified accounts. A legacy record lacking the preference is treated as enabled. Server delivery defaults off to keep unconfigured deployments usable. Configuration changes require restart.

[Events](../../backend/src/notifications/events.ts) nest event and data in a discriminated transition. Strict Zod validation catches missing recovery timestamps and unexpected fields. [Dispatch](../../backend/src/notifications/dispatcher.ts) uses a Map with runtime channel selection. The [handler](../../backend/src/notifications/email/handler.ts) checks exactly one address. [Templates](../../backend/src/notifications/email/templates.ts) use UTC, detected seconds and authenticated links. [SMTP](../../backend/src/notifications/email/smtp.ts) reuses one transporter without pooling. Pooling adds connection management before sustained demand warrants it.

## Revisit and interview questions

Evaluate provider APIs and delivery webhooks when bounce handling becomes a requirement. Review retention, opt-out semantics and access controls before adding channels. Introduce a version migration plan before incompatible payload changes.

- Which inputs must come from the locked record and which can be resolved later?
- How would worker-side recipient revalidation change privacy and availability?
- How would a new handler reject malformed data without coupling the worker to its schema?
