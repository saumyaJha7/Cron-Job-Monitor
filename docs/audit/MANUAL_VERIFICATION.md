# Manual Verification Guide

This guide covers end-to-end flows that require real OAuth credentials, interactive browser verification, real SMTP delivery, or visual/responsive inspection.

> Never paste real OAuth secrets, SMTP passwords, session cookies, or private heartbeat URLs into screenshots, logs, issues, or Git commits.

## 1. Prerequisites and local startup

1. Start Docker Desktop and launch Redis:
   ```powershell
   docker compose up -d redis
   docker compose exec redis redis-cli PING
   ```
2. Verify `backend/.env` is configured from `backend/.env.example`:
   - `MONGODB_URL` and `MONGODB_DB_NAME`
   - `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL=http://localhost:3000`, `CLIENT_ORIGIN=http://localhost:5173`
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (callback: `http://localhost:3000/api/auth/callback/google`)
   - `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` (callback: `http://localhost:3000/api/auth/callback/github`)
   - For real email checks: `NOTIFICATIONS_ENABLED=true`, `REDIS_URL=redis://127.0.0.1:6379`, dedicated test Gmail App Password or SMTP capture server, `SMTP_FROM`, `FRONTEND_URL=http://localhost:5173`
3. Verify `frontend/.env` has `VITE_API_URL=http://localhost:3000`.
4. Start both apps in separate terminals:
   ```powershell
   cd backend && bun run dev
   ```
   ```powershell
   cd frontend && bun run dev
   ```
5. Check backend health:
   ```powershell
   curl -i http://localhost:3000/health
   ```
   Expect HTTP `200` with `connections.auth: "connected"` and `connections.mongoose: "connected"`.

## 2. Live OAuth and session verification

Run in clean browser sessions (one per provider):

1. Open `http://localhost:5173/dashboard` while signed out -> verify redirect to `/login`.
2. Sign in with **Google** -> complete provider consent -> verify redirect to `/dashboard`.
3. Reload the page -> verify session persists.
4. Click account menu -> **Sign out** -> verify redirect to `/login`.
5. Navigate directly to `http://localhost:5173/dashboard` -> verify redirect to `/login`.
6. Repeat steps 1–5 for **GitHub**.
7. Cancel an OAuth prompt on one provider -> verify friendly retry alert on `/login` and confirm `GET http://localhost:3000/api/monitor` returns `401`.

## 3. Reproducible end-to-end monitor scenario

Use a disposable monitor with:

```text
Monitor name: QA Test Monitor
Interval: 15 seconds
Grace period: 5 seconds
Email notifications: Enabled
```

Expected backend timing (with default `MONITOR_CHECK_INTERVAL_MS=10000`):
- **Deadline**: `lastPingedAt + 15s + 5s = lastPingedAt + 20s`
- **Detection**: `20s` to `~30s+` after the last heartbeat (strict `>` deadline plus up to one scan cycle)
- **Frontend display**: additional `0–10s` polling delay (or click **Refresh** to check immediately)

### Sequence

1. Create `QA Test Monitor` from the dashboard.
2. Verify initial status is **Pending**, **Last heartbeat** is `Never`, and both history sections are empty.
3. Click **Reveal** on the Heartbeat URL to inspect it briefly, then **Hide**, and click **Copy**.
   ```powershell
   $HEARTBEAT_URL = "<paste-copied-heartbeat-url>"
   ```
4. Send the first heartbeat:
   ```powershell
   curl.exe -fsS -X POST "$HEARTBEAT_URL"
   ```
   Expect HTTP `200` `{ "success": true, "message": "Heartbeat recorded successfully" }`.
5. Wait up to 10s (or click **Refresh**). Verify:
   - Status is **Healthy**.
   - **Recent Heartbeats** shows **1** entry.
   - **Incident History** is still empty.
   - **No** recovery email is sent.
6. Confirm `GET` cannot mutate state:
   ```powershell
   curl.exe -i "$HEARTBEAT_URL"
   ```
   Expect HTTP `404`.
7. Stop sending heartbeats and wait `~35–45 seconds`.
8. Verify:
   - Status is **Down**.
   - **Incident History** shows **1 Ongoing** incident.
   - Backend logs show `Notification generated`, `Notification enqueue acknowledged`, `Notification processing`, `Notification accepted by provider`, `Notification completed`.
   - Test inbox receives **1** `[DOWN] QA Test Monitor` email (contains UTC detected timestamp, expected interval, grace period, link to `/monitors/:id`, and **no** heartbeat URL).
9. Wait through 2 more monitoring scans (`~25s`). Verify:
   - Still **1** open incident (no duplicate).
   - No second `[DOWN]` email.
10. Send a recovery heartbeat:
    ```powershell
    curl.exe -fsS -X POST "$HEARTBEAT_URL"
    ```
11. Wait up to 10s (or click **Refresh**). Verify:
    - Status is **Healthy**.
    - Incident is **Resolved** with a nonnegative **Detected downtime**.
    - **Recent Heartbeats** shows **2** entries (newest first).
    - Test inbox receives **1** `[RECOVERED] QA Test Monitor` email matching the incident start, recovery timestamp, and detected downtime.
12. Click **Edit Monitor**, uncheck **Email notifications**, save, and reload the page -> verify preference persists as **Off**.
13. Repeat steps 7–10 (downtime + recovery). Verify:
    - Incident history records the second outage and resolution.
    - **No** new notification jobs or emails are generated.
14. Delete `QA Test Monitor` via **Delete** -> confirm in dialog -> verify redirect to `/dashboard`.
15. Re-send a heartbeat to the deleted URL:
    ```powershell
    curl.exe -i -X POST "$HEARTBEAT_URL"
    ```
    Expect HTTP `404`.

## 4. Responsive and accessibility spot-check

Inspect Landing, Login, Dashboard, Monitor Details, and Create/Edit/Delete dialogs at:
- `375px` (mobile)
- `768px` (tablet)
- `1024px` (small laptop)
- `1440px` (desktop)

Verify:
- No horizontal overflow or clipped buttons/controls.
- Long monitor names wrap cleanly; heartbeat URL wraps cleanly.
- Status badges show text (`Healthy`, `Pending`, `Down`), not color alone.
- Tab navigation shows visible focus outlines on all interactive controls.
- Dialogs trap focus and dismiss cleanly with `Escape`.

## 5. Failure simulation (local only)

1. Stop only the local Redis container:
   ```powershell
   docker compose stop redis
   ```
2. Trigger a downtime/recovery transition on a test monitor -> verify MongoDB state and incident history still update normally, heartbeat POST still returns `200`, and backend logs a prompt publication failure without crashing.
3. Restart Redis:
   ```powershell
   docker compose start redis
   ```
4. Trigger a fresh downtime/recovery -> verify new notification jobs process normally.

## 6. Cleanup

- Delete any disposable QA monitors from the dashboard.
- Clear test emails from the dedicated test mailbox if desired.
- Stop local Redis when finished:
  ```powershell
  docker compose stop redis
  ```
