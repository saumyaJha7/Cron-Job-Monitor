# Security Review

## 1. Security boundaries

| Boundary | Enforcement | Source |
|---|---|---|
| Browser sessions & OAuth | Better Auth with native `MongoClient`, `encryptOAuthTokens: true`, 7-day expiry / 24-hour update age, HttpOnly cookies | `backend/src/config/auth.ts` |
| Protected API routes | `requireAuth` resolves validated session from incoming cookies/headers; owner ID is always `req.user.id` | `backend/src/middleware/auth.ts` |
| Monitor ownership (IDOR/BOLA) | All CRUD and history queries scope by `{ _id: monitorId, userId }`; unowned and missing monitors both return `404` | `backend/src/controllers/monitor.controller.ts` |
| CSRF & origin checks | `verifyTrustedOrigin` validates `Origin` and `Sec-Fetch-Site: cross-site` on mutating `/api/*` routes (excluding `/api/heartbeat/*`) | `backend/src/app.ts` |
| Heartbeat ingestion | Unauthenticated possession of 256-bit random hex token (`^[a-f0-9]{64}$`); `POST` only; body ignored (no timestamp/owner/recipient spoofing) | `backend/src/controllers/heartbeat.controller.ts`, `backend/src/utils/token.ts` |
| Notification recipients | Always looked up from Better Auth `user` collection; requires `emailVerified === true` and strict email schema | `backend/src/notifications/producer.ts` |
| Email content & headers | Control chars / Unicode separators stripped and trimmed in subjects; HTML escaped (`& < > " '`); dashboard URL built from validated origin + 24-hex monitor ID; no heartbeat URLs included | `backend/src/notifications/email/templates.ts`, `backend/src/notifications/config.ts` |
| Secret & PII redaction | Heartbeat tokens, MongoDB URIs, and Redis URIs redacted from worker/request error logs; `secretToken` excluded from list/update/notification payloads | `backend/src/utils/redact.ts`, `backend/src/controllers/monitor.controller.ts` |
| Cache isolation | Frontend creates a fresh `QueryClient` keyed by `session.user.id` and clears it on unmount; backend sets `Cache-Control: no-store` on authenticated monitor & `/api/me` responses | `frontend/src/App.tsx`, `backend/src/controllers/monitor.controller.ts`, `backend/src/routes/user.routes.ts` |

## 2. Vulnerabilities and issues discovered

| ID | Severity | Vulnerability / Issue | Fix applied | Status |
|---|---|---|---|---|
| AUD-001 | P1 | Unbounded `interval` / `gracePeriod` allowed huge integers (e.g., `1e13`) that overflow MongoDB's `$add`/`$multiply` date expression in `monitor.worker.ts`, letting any authenticated user crash every background scan for all users (cross-user DoS). `name` and `desc` also lacked max lengths. | Added upper bounds (`interval <= 31,536,000s`, `gracePeriod <= 2,592,000s`, `name <= 120`, `desc <= 500`) to backend Zod validator, Mongoose model, and frontend Zod schema. | Fixed & verified |
| AUD-002 | P2 | `GET /api/me` returned the raw `req.authSession.session` object (exposing the raw session `token`, `ipAddress`, and `userAgent`) without `Cache-Control: no-store`. | Projected only non-sensitive session metadata (`id`, `userId`, `expiresAt`, `createdAt`, `updatedAt`) and added `Cache-Control: no-store`. | Fixed |
| AUD-003 | P2 | `getMonitors` and `updateMonitor` omitted `Cache-Control: no-store`; Express left `X-Powered-By` enabled and omitted `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`. | Added `Cache-Control: no-store` to both handlers, disabled `x-powered-by`, and added baseline response security headers. | Fixed |
| AUD-004 | P2 | `app.ts` global error handler logged raw error objects (`console.error("Unhandled request error:", err)`), risking exposure of tokens or database URIs in unexpected errors. | Shared `redactSensitive()` helper in `backend/src/utils/redact.ts`; logs only error name and redacted message. | Fixed & verified |
| AUD-006 | P2 | Trailing slashes in `CLIENT_ORIGIN` / `BETTER_AUTH_TRUSTED_ORIGINS` were not normalized, risking unexpected 403/CORS rejections in production. | Normalized origins via `normalizeOrigin()` in `app.ts` and `auth.ts`. | Fixed & verified |

## 3. Secret management and dependency audit

- **Tracked files check**: `git ls-files` confirmed no `.env`, `.pem`, `.key`, or credential files are committed.
- **Content pattern scan**: `git grep` for `mongodb+srv://user:pass@`, `ghp_*`, `GOCSPX-*`, `AKIA*`, `sk-*`, and PEM private keys returned **zero matches** across tracked files.
- **Dependency audit (`bun audit`)**:
  - `backend`: **No vulnerabilities found** (`bun audit v1.3.14`).
  - `frontend`: **No vulnerabilities found** (`bun audit v1.3.14`).

## 4. Residual risks and accepted trade-offs

1. **Heartbeat token in URL path**: Required by the simple cron webhook contract. Any reverse proxy, CDN, or access log in front of Express must redact `/api/heartbeat/*` paths. Anyone possessing a token can send heartbeats (or prevent downtime detection / trigger recovery).
2. **No rate limiting**: Heartbeat and authenticated endpoints do not have application-level rate limiting in the MVP. Consider reverse-proxy/WAF rate limiting before public launch.
3. **OAuth callback `error_description` display**: `frontend/src/App.tsx` renders URL `error_description` as escaped text inside the login alert. React prevents XSS, but a crafted link could display misleading text (P3).
4. **Redis queue provenance**: Any client with write access to Redis can enqueue well-formed jobs; runtime schema validation cannot prove provenance. Keep Redis private, authenticated, and TLS-encrypted.
5. **Best-effort notification delivery & snapshot staleness**: Already-queued notifications may still be sent after preference changes, email changes, or monitor deletion (accepted ADR-011/012 trade-offs).
6. **CSP headers**: Not enforced by the Express API (JSON only); configure Content-Security-Policy on the frontend static host / CloudFront distribution.
7. **Live cookie flags**: Better Auth enforces `Secure` cookies automatically for HTTPS `baseURL` (`BETTER_AUTH_URL=https://...`). Confirm in browser DevTools after HTTPS deployment (`HttpOnly`, `Secure`, `SameSite=Lax`).
