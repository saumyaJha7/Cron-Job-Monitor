# MVP Stabilization Audit Report

## 1. Scope and environment

- **Scope**: Full-stack inspection, security review, concurrency/reliability audit, targeted defect fixes, regression testing, and documentation alignment under feature freeze.
- **OS / Runtime**: Windows, Bun `1.3.14`, Node.js `v22.14.0`, Docker `28.5.1` (`redis:7.4.11-alpine`).
- **Git state at start**: Clean working tree on `main` at commit `1b49e34`.

## 2. Baseline results (before fixes)

| Check | Command | Result |
|---|---|---|
| Backend typecheck | `node backend/node_modules/typescript/bin/tsc --noEmit -p backend/tsconfig.json` (also `bun run --cwd backend --silent typecheck`) | Passed (0 errors) |
| Backend bundle | `bun build backend/src/index.ts --target=bun --packages=external --outfile=$env:TEMP/cron-audit-build.js` | Passed (30 modules, 49.98 KB) |
| Backend unit tests | `bun test --cwd backend` | Passed: 7 pass, 2 opt-in skip, 0 fail (54 `expect()` calls) |
| Frontend typecheck | `node frontend/node_modules/typescript/bin/tsc -b frontend/tsconfig.json` | Passed (0 errors) |
| Frontend lint | `node frontend/node_modules/oxlint/bin/oxlint frontend/src` | Passed (0 warnings, 0 errors, 42 files) |
| Frontend build | `node frontend/node_modules/vite/bin/vite.js build frontend` | Passed (built in 3.60s) |
| Dependency audit | `bun audit --cwd backend` & `bun audit --cwd frontend` | Passed (no vulnerabilities found) |
| Environment note | Inside the Windows sandbox, `bun` failed with `CouldntReadCurrentDirectory`; `tsc`, `oxlint`, and `vite` ran cleanly inside the sandbox via `node`, while `bun test` / `bun build` / `docker` ran outside the sandbox. | Documented |

## 3. Findings summary

| ID | Area | Severity | Finding | Status | Verification |
|---|---|---|---|---|---|
| AUD-001 | Validation / Worker DoS | P1 | `interval` and `gracePeriod` had no upper bounds in `monitor.validator.ts`, `monitor.model.ts`, or `frontend/src/schemas/monitor.schema.ts`. A huge integer (e.g., `1e13`) overflows MongoDB's `$add`/`$multiply` date expression in `monitor.worker.ts`, breaking every scan across all users. `name` and `desc` also lacked max lengths. | Fixed | `backend/tests/stabilization.test.ts` + frontend schema check |
| AUD-002 | Security / Session exposure | P2 | `GET /api/me` returned the raw `req.authSession.session` object (exposing the raw session `token`, `ipAddress`, and `userAgent`) without `Cache-Control: no-store`. | Fixed | Code inspection + typecheck/bundle |
| AUD-003 | Security / Headers & caching | P2 | `getMonitors` and `updateMonitor` omitted `Cache-Control: no-store`; Express left `X-Powered-By` enabled and omitted `X-Content-Type-Options: nosniff` / `Referrer-Policy: no-referrer`. | Fixed | Code inspection + typecheck/bundle |
| AUD-004 | Logging / Redaction | P2 | `app.ts` global error handler logged raw `err` objects (`console.error("Unhandled request error:", err)`), risking exposure of 64-hex tokens or DB URIs. | Fixed | `redactSensitive` unit tests in `stabilization.test.ts` |
| AUD-005 | Reliability / SMTP | P2 | `smtp.ts` compared `result.accepted[0] !== message.to` case-sensitively, risking spurious retries if an SMTP server normalizes recipient casing. | Fixed | Local SMTP stub test in `stabilization.test.ts` |
| AUD-006 | Config / Origin matching | P2 | Trailing slashes in `CLIENT_ORIGIN` or `BETTER_AUTH_TRUSTED_ORIGINS` were not normalized in `app.ts` or `auth.ts`, risking unexpected 403/CORS failures. | Fixed | `normalizeOrigin` unit tests in `stabilization.test.ts` |
| AUD-007 | Testability / Worker | P2 | Overdue deadline logic was unexported and `checkMonitors(currentTime)` ignored `currentTime` inside `detectDowntime` (intentionally using wall clock for race safety), making strict boundary unit testing indirect. | Fixed | `isMonitorOverdue` & `buildOverdueFilter` tests in `stabilization.test.ts` |
| AUD-008 | Email template polish | P2 | `templates.ts` replaced control chars with spaces without `.trim()`, leaving trailing spaces in subjects when names ended with control chars. | Fixed | Subject trim test in `stabilization.test.ts` |
| AUD-009 | Documentation | P2 | `backend/README.md` referenced nonexistent `bun run index.ts`; `frontend/README.md` was still the stock Vite template. | Fixed | Updated both READMEs |
| AUD-010 | Frontend / UX | P3 | `MonitorDetailsPage` fires history requests in parallel on initial render even for malformed IDs before `useMonitor` returns `400`. | Documented | Intentional trade-off (avoids waterfall on valid IDs) |
| AUD-011 | Security / Login UI | P3 | `App.tsx` displays OAuth URL `error_description` directly as escaped text (no XSS, but potential content spoofing on crafted links). | Documented | `SECURITY_REVIEW.md` |
| AUD-012 | Worker resilience | P3 | `overdue()` uses `$add: ["$interval", "$gracePeriod"]`; a raw DB document missing `gracePeriod` would evaluate to `null` (Mongoose schema enforces default `60`). | Documented | Low risk |
| AUD-013 | Config / IPv6 | P3 | `notifications/config.ts` `SMTP_HOST` regex `/^[a-zA-Z0-9.-]+$/` does not accept bracketed IPv6 literals like `[::1]`. | Documented | Low risk |

**No P0 (critical) defects were found.** One **P1** defect (AUD-001) was found and fixed.

## 4. Changes implemented

1. **`backend/src/utils/redact.ts`** (new): Shared `redactSensitive()` (64-hex tokens, `mongodb(+srv)://`, `redis(s)://`) and `normalizeOrigin()`.
2. **`backend/src/validators/monitor.validator.ts`**, **`backend/src/models/monitor.model.ts`**, **`frontend/src/schemas/monitor.schema.ts`**: Enforced `MAX_NAME_LENGTH = 120`, `MAX_DESC_LENGTH = 500`, `MAX_INTERVAL_SECONDS = 31_536_000` (1 year), and `MAX_GRACE_PERIOD_SECONDS = 2_592_000` (30 days) consistently across frontend, API validator, and Mongoose schema.
3. **`backend/src/routes/user.routes.ts`**: Removed raw `token` (and `ipAddress`/`userAgent`) from `GET /api/me` response and added `Cache-Control: no-store`.
4. **`backend/src/controllers/monitor.controller.ts`**: Added `Cache-Control: no-store` to `getMonitors` and `updateMonitor`.
5. **`backend/src/app.ts`** & **`backend/src/config/auth.ts`**: Disabled `x-powered-by`, added `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`, normalized configured origins, and sanitized unhandled error logs.
6. **`backend/src/workers/monitor.worker.ts`**: Reused `redactSensitive()` from `utils/redact.ts`; exported `isMonitorOverdue` and `buildOverdueFilter` without changing wall-clock race protection in `detectDowntime`.
7. **`backend/src/notifications/email/smtp.ts`**: Made recipient acceptance check case-insensitive.
8. **`backend/src/notifications/email/templates.ts`**: Added `.trim()` after control-character stripping.
9. **`backend/tests/stabilization.test.ts`** (new): 5 focused deterministic regression tests covering validation bounds, strict `>` deadline boundaries, `MONITOR_CHECK_INTERVAL_MS`, redaction/origin/token/subject helpers, and case-insensitive SMTP acceptance.
10. **`backend/README.md`**, **`frontend/README.md`**: Updated stale/template setup documentation.

## 5. Final verification results (after fixes)

| Check | Result |
|---|---|
| Backend `tsc --noEmit` | Passed (0 errors) |
| Backend `bun build` | Passed (31 modules, 51.83 KB) |
| Backend unit tests (`bun test --cwd backend`) | Passed: 12 pass, 2 opt-in skip, 0 fail (112 `expect()` calls) |
| BullMQ + Docker Redis 7.4.11 (`TEST_REDIS_URL=redis://127.0.0.1:36379 bun test --cwd backend tests/notifications.test.ts`) | Passed: 7 pass, 0 fail (58 `expect()` calls); confirmed `appendonly=yes`, `maxmemory-policy=noeviction`; container/volume removed cleanly |
| MongoDB Atlas isolated DB (`RUN_INCIDENT_DB_TESTS=1 bun test --cwd backend tests/incidents.test.js`) | Passed: 1 pass, 0 fail (99 `expect()` calls, 21.9s); confirmed random `inc_<uuid>` DB removed |
| Frontend `tsc -b` | Passed (0 errors) |
| Frontend `oxlint` | Passed (0 warnings, 0 errors, 42 files) |
| Frontend `vite build` | Passed (built in 1.26s) |
| Frontend Zod schema & format probe (`bun -e`) | Passed |
| `bun audit` (backend & frontend) | Passed (no vulnerabilities found) |

## 6. Accepted architectural trade-offs (not defects)

- Single-process deployment required for in-memory `monitor-lock.ts`.
- Best-effort MongoDB-to-Redis notification publication (no transactional outbox; loss possible if Redis is offline or process crashes before enqueue).
- At-least-once notification delivery (duplicate emails possible if worker crashes between SMTP acceptance and BullMQ completion).
- Reconciliation does not replay historical notifications.
- Snapshot-based notification jobs may reflect slightly stale preferences/emails after enqueue.
- Non-transactional, best-effort cascade deletion for heartbeats and incidents.
- Asynchronous 30-day MongoDB TTL deletion for heartbeats.
- Latest 50 rows cap with no pagination; short polling (10s / 60s fallback) instead of WebSockets/SSE.

## 7. Historical proposed Code0 review activities

> This is a historical list of suggested independent activities. It does not claim that every proposal was performed. The three genuine completed CodeZero activities are recorded separately in [CODE0_USAGE.md](../CODE0_USAGE.md). None of the changes in this audit are represented as Code0 work.

1. **Per-monitor mutex and concurrency correctness**
   - Files: `backend/src/utils/monitor-lock.ts`, `backend/src/controllers/heartbeat.controller.ts`
   - Question: Why does `withMonitorLock` use a separate `release` promise instead of chaining operation results directly, and what happens if `tails.delete(key)` runs without checking `tails.get(key) === tail`?
   - Prompt: *"Trace `withMonitorLock` with three concurrent operations where the first rejects. Identify any edge case that could break mutual exclusion or leak map entries, and suggest tests."*
   - Independent check: Re-run `bun test --cwd backend tests/monitor-lock.test.ts` and trace line-by-line.

2. **Incident reconciliation and failure semantics**
   - Files: `backend/src/services/incident.service.ts`, `backend/src/workers/monitor.worker.ts`
   - Question: What happens if `recordDowntime()` fails during a worker scan, and then a recovery heartbeat arrives before the next worker scan?
   - Prompt: *"Trace `detectDowntime`, `recordHeartbeat`, and `reconcileIncident` when `Incident.create()` fails on the down transition and the next event is a heartbeat recovery. Explain the exact resulting incident state and notification behavior."*
   - Independent check: Compare with `tests/incidents.test.js` lines 195–225.

3. **Redis producer vs consumer connection separation**
   - Files: `backend/src/notifications/queue.ts`
   - Question: Why must the producer disable offline queueing while the worker sets `maxRetriesPerRequest: null`?
   - Prompt: *"Review `openQueue` in `backend/src/notifications/queue.ts`. Evaluate whether Redis disconnects during `enqueue` or shutdown can hang requests or cause unhandled rejections."*
   - Independent check: Run the offline Redis stop/start test in `MANUAL_VERIFICATION.md` section 5.

4. **SMTP error classification and retry behavior**
   - Files: `backend/src/notifications/email/smtp.ts`, `backend/src/notifications/worker.ts`
   - Question: Which SMTP errors bypass BullMQ retries, and could any transient error be misclassified as permanent?
   - Prompt: *"Audit `smtpFailure` against RFC 5321/3463 enhanced status codes. Check whether temporary 4xx errors, auth errors, or policy 550 errors are safely classified as retryable."*
   - Independent check: Review `tests/notifications.test.ts` lines 99–121 and run `bun test`.

5. **Authorization boundaries and secret handling**
   - Files: `backend/src/controllers/monitor.controller.ts`, `backend/src/routes/user.routes.ts`, `backend/src/app.ts`
   - Question: Can any authenticated endpoint leak existence of another user's monitor, raw `secretToken`, or session `token`?
   - Prompt: *"Audit every route in `monitor.controller.ts`, `user.routes.ts`, and `heartbeat.controller.ts` for BOLA/IDOR, response field leakage, caching headers, and secret logging."*
   - Independent check: Test two users via direct API requests as documented in `TEST_MATRIX.md`.
