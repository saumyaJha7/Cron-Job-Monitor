# Deployment Readiness

This document covers pre-deployment requirements and constraints for **Cron Job Monitor** without performing any production deployment.

> **Deployment constraint:** Run **one** backend process/instance. The per-monitor mutex (`backend/src/utils/monitor-lock.ts`) is in-memory and process-local. Running multiple replicas risks concurrent monitor transitions and inconsistent incident state.

## 1. Required services

| Service | Purpose | Recommended MVP hosting |
|---|---|---|
| Frontend static site | React + Vite production bundle (`frontend/dist`) | S3 + CloudFront (or equivalent static HTTPS host) |
| Backend runtime | Single Bun/Express process + monitoring worker + optional notification worker | ECS Fargate (1 task), EC2 + systemd, or container PaaS supporting long-running workers |
| Database | MongoDB (Better Auth native client + Mongoose) | MongoDB Atlas (with index creation permissions) |
| Queue (optional) | Redis 7+ with persistence for BullMQ | Amazon ElastiCache for Redis (`noeviction`, TLS, auth, private VPC) |
| Email (optional) | Outbound SMTP | Amazon SES (production) or dedicated test SMTP (local only) |

> Serverless functions (e.g. AWS Lambda) are **not** compatible with the current backend because it runs a persistent Express server, recursive `setTimeout` monitoring worker, process-local mutex, and BullMQ worker.

## 2. Environment variables

### Backend (`backend/.env.example`)

| Variable | Required | Production guidance |
|---|---|---|
| `PORT` | Optional | Default `3000` |
| `MONGODB_URL` | Yes | Atlas SRV or VPC-restricted URI stored in secret manager |
| `MONGODB_DB_NAME` | Optional | Default `cron_job_monitor` |
| `DNS_SERVERS` | Optional | Only if SRV DNS lookups fail in the runtime environment |
| `BETTER_AUTH_SECRET` | Yes | 32+ char random secret (`openssl rand -base64 32`) |
| `BETTER_AUTH_URL` | Yes | Public HTTPS backend origin (no trailing slash) |
| `PUBLIC_BASE_URL` | Optional | Override if heartbeat URLs use a different public origin |
| `CLIENT_ORIGIN` | Yes | Exact HTTPS frontend origin (trailing slashes are now normalized) |
| `BETTER_AUTH_TRUSTED_ORIGINS` | Optional | Comma-separated additional allowed origins |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Optional | Callback: `<BETTER_AUTH_URL>/api/auth/callback/google` |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Optional | Callback: `<BETTER_AUTH_URL>/api/auth/callback/github` |
| `MONITOR_CHECK_INTERVAL_MS` | Optional | Default `10000` ms (1 to `2147483647`) |
| `NOTIFICATIONS_ENABLED` | Optional | Literal `true` or `false` (default `false`) |
| `REDIS_URL` | If enabled | `rediss://` with auth over private network |
| `NOTIFICATION_WORKER_CONCURRENCY` | Optional | Default `5` (range `1–100`) |
| `NOTIFICATION_MAX_ATTEMPTS` | Optional | Default `5` (range `1–20`) |
| `NOTIFICATION_BACKOFF_MS` | Optional | Default `10000` ms |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | If enabled | Use provider SMTP credentials (SES in AWS); `SMTP_FROM` must be verified |
| `SMTP_PORT`, `SMTP_SECURE`, `SMTP_REQUIRE_TLS` | Optional | Default `587`, `false`, `true` (or `465`, `true` for implicit TLS) |
| `FRONTEND_URL` | If enabled | Exact HTTPS frontend origin without path/query |

### Frontend (build-time)

| Variable | Required | Production guidance |
|---|---|---|
| `VITE_API_URL` | **Yes** | Public HTTPS backend URL baked into the Vite bundle at build time (falls back to `http://localhost:3000` if omitted!) |

## 3. Build and startup commands

### Frontend

```bash
cd frontend
bun install --frozen-lockfile
VITE_API_URL="https://api.your-domain.com" bun run build
# Output: frontend/dist/
```

### Backend

```bash
cd backend
bun install --frozen-lockfile
bun run typecheck
bun run start   # runs: bun run src/index.ts
```

Optional bundle check:

```bash
bun build backend/src/index.ts --target=bun --packages=external --outfile=/tmp/backend-bundle.js
```

## 4. Redis configuration requirements

Verified locally with `compose.yaml` (`redis:7.4.11-alpine` pinned by digest):
- `appendonly yes`
- `appendfsync everysec`
- `maxmemory-policy noeviction` (required by BullMQ)
- Port `6379` bound to loopback in Compose (`127.0.0.1:${REDIS_HOST_PORT:-6379}:6379`)
- In production: TLS (`rediss://`), authentication, private subnet/security group only.

## 5. Graceful shutdown and health checks

- Health endpoint: `GET /health` returns HTTP `200` when both Better Auth native `MongoClient` and Mongoose connections respond to `ping`, or `503` otherwise.
- Configure container stop timeout >= **45 seconds** (`SHUTDOWN_TIMEOUT_MS = 40_000`; notification drain up to `25_000` ms).
- Note: hosting provider must allow outbound TCP to MongoDB, Redis (private VPC), and SMTP port `587`/`465`.

## 6. Pre-deployment checklist

- [ ] `VITE_API_URL` set to production HTTPS backend URL before running `bun run build`.
- [ ] `BETTER_AUTH_SECRET`, OAuth secrets, `MONGODB_URL`, `REDIS_URL`, and `SMTP_PASS` stored in secret manager (not committed).
- [ ] Google and GitHub OAuth apps have production callback URLs registered.
- [ ] MongoDB user has permission to create indexes on `monitors`, `heartbeats`, and `incidents` (note: `Incident.init()` runs before HTTP listen).
- [ ] Redis `maxmemory-policy` is set to `noeviction`.
- [ ] Single backend replica configured (desired count = `1`).
- [ ] Reverse proxy / load balancer does **not** log full URL paths for `/api/heartbeat/*` (contains secret token).
- [ ] Reverse proxy / frontend host sets `Strict-Transport-Security` and CSP headers if applicable.
- [ ] SES sender domain verified and production access approved (if leaving sandbox mode).

## 7. Post-deployment smoke tests

1. `GET https://api.your-domain.com/health` returns `200` with both connections `connected`.
2. Unauthenticated `GET https://api.your-domain.com/api/monitor` returns `401`.
3. Sign in with Google and GitHub on production frontend; reload and confirm session persistence.
4. Create a disposable monitor, send a heartbeat POST, confirm `Healthy` + 1 heartbeat, wait past deadline, confirm `Down` + 1 incident (+ email if enabled), send recovery POST, confirm `Healthy` + resolved incident (+ recovery email), delete monitor, confirm `404` on heartbeat URL.

## 8. Remaining blockers before public launch

- Live OAuth callback completion (Google & GitHub) must be manually verified by the account holder.
- Real external SMTP delivery & inbox receipt must be verified with production/test SMTP credentials.
- Hosting environment (container image/Dockerfile or PaaS config) is not yet added to the repository (out of scope during feature freeze).
- Reverse-proxy log redaction for `/api/heartbeat/:secretToken` must be configured at the infrastructure layer.
