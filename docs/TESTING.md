# Verification

## Local checks

Use Bun with installed dependencies in each package. From backend, run the following PowerShell commands. Configure the existing environment variables first, including MongoDB, the Better Auth secret and a base URL. Use a test cluster with permission to create indexes and drop the test database.

```powershell
bun run typecheck
bun build src/index.ts --target=bun --packages=external --outfile=$env:TEMP/incident-build.js
bun test
$env:RUN_INCIDENT_DB_TESTS = "1"
bun test
Remove-Item Env:RUN_INCIDENT_DB_TESTS
```

The first test command runs the mutex and notification checks and skips MongoDB and Redis integration by default. The opt-in suite creates a random inc_ database and checks its name before dropping it in finally. A hard interruption can bypass cleanup. Run in a separate test process. The suite checks real anonymous rejection, then substitutes test session identities for owner and stranger. It never starts the recurring worker. It invokes the same scan directly.

From frontend run `bun run lint` and `bun run build`. There is no dedicated backend build script. The command above checks bundling with package imports external.

## Reproduce the browser flow

1. Run `bun run dev` in each package with the client origin and OAuth callbacks configured. Sign in and create a disposable monitor with a short interval and zero grace. Confirm empty histories.
2. Use the displayed POST command once. Refresh and confirm Healthy, one receipt and zero incidents. Keep the URL private.
3. Wait beyond the deadline plus a full scan. Refresh for Down and one Ongoing period. Refresh again after another scan. There should still be only one period.
4. POST again and refresh. Check Healthy, a second receipt and a Resolved period. Compare local start and end times with the displayed duration. Repeat the outage and recovery. Verify the first end time remains unchanged.
5. Throttle or block just the incidents request in a test browser. Verify loading or retry while details and receipts remain usable. Restore access and retry. Check narrow and wide viewports.
6. Record the disposable monitor ID. Cancel deletion once, then confirm. Reopen its link and check 404. In MongoDB use the saved ObjectId to count matching rows in heartbeats and incidents. Both should be zero. Sign out and verify a direct details URL redirects to login.

## Automatic UI refresh

See the [feature guide](features/automatic-ui-refresh.md) for the expected scheduling and [ADR-009](decisions/ADR-009-ui-synchronization-strategy.md) for theoretical volumes. Use disposable monitors, filter DevTools Network to monitor GETs and keep the tab visible. Avoid saving request headers, response bodies or private heartbeat URLs.

1. Create two pending monitors. Leave one unchanged. Watch its details for at least 70 seconds. Expect one cold read per resource, details roughly every 10 seconds and both histories again around 60 seconds. Check that the successful local time advances even with unchanged values.
2. Open the dashboard and the second monitor in separate visible windows. Give it a short interval long enough to see Healthy before timeout. POST externally, stop signals through the deadline and worker scan, then POST again. Without clicking Refresh, compare summary counts, status, last receipt, transition time, Ongoing and Resolved. A healthy repeat should refresh receipts alone. A timeout should refresh incidents alone.
3. Click **Refresh** on each page. Expect one list read or three detail-page reads. Try during a slow poll. Leave an unsaved edit open and send another signal. Check input, scrolling and skeletons at mobile and desktop widths. Switch monitors rapidly and check that only the active ID continues polling.
4. Hide a tab for more than one interval and restore it. Toggle offline and online. Check that active queries revalidate even inside the fresh window. Simulate HTTP 503 through the retry on the list, details and one history. Confirm cached values, a warning and a fixed primary timestamp when the primary read fails. Restore service and check recovery.
5. Delete a monitor from another session of the same owner. Verify the missing-monitor screen. During a slow list read, sign out and confirm idle traffic on the login page. Sign in as a different test user, check list isolation and open the first user's link. Remove the session cookie and wait for a primary read to return to sign-in.

### Polling run results

The temporary Playwright Core harness used headless Chrome 159, production bundles, loopback Express, isolated MongoDB databases and simulated GitHub identities through real Better Auth callbacks. The worker delay was shortened to one second for test runs. Browser polling used the production intervals and wall clock.

- Dashboard list requests occurred at 0, 10.3, 20.5 and 30.8 seconds from the manual baseline. Counts matched Pending → Healthy → Down → Healthy. Details showed the same transitions, new receipts, a transition time and ongoing then resolved downtime. Timeout fetched incidents alone. A healthy repeat fetched receipts alone and preserved an unsaved edit.
- On the unchanged monitor, detail GETs began at 0.9, 11.2, 21.4, 31.7, 42.6, 52.9 and 63.6 seconds. Each history began at 0.9 and 61.3 seconds. Manual details refresh with a new receipt issued one GET per resource. Returning to the list stopped detail traffic. These are observations from individual runs.
- Simulated 503 responses triggered one retry. The list and details retained cached data and their previous times, then recovered automatically. A failed receipt refresh kept its cached empty state and recovered on manual refresh. External deletion showed the missing-monitor screen.
- Synthetic hidden/visible events paused a primary interval and revalidated all three resources on return. Synthetic reconnect and Playwright browser-context offline/online also revalidated. Rapid navigation between two monitors preserved separate histories. A held list response during sign-out, a second simulated identity, owner isolation and cookie removal leading to login were checked.
- Dashboard and details passed horizontal overflow checks at 320, 375, 768 and 1280 CSS pixels. The updated 51-signal regression passed in Chrome at the widths below. A steady poll advanced the clock without skeletons, a busy button, a change to the measured details position or loss of page or receipt-list scroll. The old assertion requiring an empty page before manual refresh was removed because automatic reads can now complete during ingestion.
- Frontend lint and TypeScript/Vite build, backend type check and bundle passed. Default Bun tests passed the lock test and skipped the opt-in suite. With database tests enabled both passed with 81 assertions. Temporary databases were removed.
- The polling run did not exercise live OAuth, physical devices, native tab suspension or production worker timing. The four-engine results below describe the earlier redesign run.

An early sign-out run showed a second list GET during the redirect. The header now leaves navigation to the session guard. In the repeat run Chrome aborted the held automatic GET and issued no further list read during the next 10.8 seconds on the sign-in page.

## Race and failure coverage

The database test intercepts completed Mongoose queries and uses promises to pause and resume specific boundaries. It inserts a receipt or interval edit after candidate selection, delays token lookup across detection or deletion, and starts recovery or deletion while the worker holds the lock. Parallel POSTs must leave lastPingedAt equal to the maximum receipt. A standalone queue test checks key normalization, isolation, failure release, order and cleanup.

Scoped method replacements inject failures and restore the originals. Expect sanitized errors for deliberately failed writes. Verify down survives a failed insert, healthy survives a failed resolution and the next scan repairs each case. Legacy, stale and pending records are seeded only in the disposable database. Test both cleanup directions, including the inaccessible orphan left after an incident cleanup failure.

## Earlier incident and heartbeat checks

The final opt-in run passed both test files with 81 assertions and no failures. Default mode passed the mutex test and skipped the database suite as intended.

- Backend type checking and Bun bundling passed. Frontend lint and TypeScript/Vite build passed with a JavaScript chunk-size warning.
- Real MongoDB listIndexes checks confirmed the history and partial unique indexes in an isolated database. Duplicate open insertion returned 11000. The test also checks resolved rows, separate monitors, session rejection, owner scope, response projection, ordering and the 50-row limit.
- An initial 90-second integration run timed out and another stalled on the promise matcher. The test now captures the duplicate error directly. An additional mock returned a rejected promise where Mongoose expects a chainable query. It now throws synchronously at that boundary. Temporary databases from interrupted runs were removed.
- A temporary Playwright Core harness ran the production frontend in headless Chrome on isolated ports after the default API port was occupied. It exercised Better Auth callbacks with simulated GitHub responses, reload, sign-out and sign-in, creation, editing, cancellation, deletion, heartbeat refresh, delayed and failed requests, retry, two downtime/recovery cycles per viewport, and database cleanup. Full flows used 1440 and 375 CSS pixels. Additional details-page overflow checks used 320, 390, 430, 640, 768 and 1024 pixels. The harness used a 650 ms scan delay. Browser automation was temporary and is not a package dependency.
- Live Google and GitHub sign-in, physical mobile devices, long-term expiration, forced process crashes and production index inspection were outside these isolated checks. No claim of multi-process serialization is made.

## Premium dark browser regression

The temporary Playwright Core suite ran on Windows against a production Vite build with Express, MongoDB and the monitoring worker. Each browser used a fresh test identity. The worker delay was one second and the application kept its normal polling intervals. The integration suite supplied GitHub responses and exercised the real local Better Auth callback. The separate live attempts are recorded below.

| Browser or engine | Touch workflow at 390px | Six layout widths | Simulated Google and GitHub cancellation |
| --- | --- | --- | --- |
| WebKit 27.2 | Passed | Passed | Passed |
| Firefox 162.0.1 | Passed | Passed | Passed |
| Edge 159.0.4402.55 | Passed | Passed | Passed |
| Chrome 159.0.8154.112 | Passed | Passed | Passed |

### Reproduce the workflow

1. Enable touch and reduced motion. Open the mobile menu, follow Demo, simulate a missed heartbeat, send a heartbeat and reset. Confirm the simulation leaves the monitor API idle.
2. Visit the protected dashboard signed out. Complete sign-in, reload, delay the list response and check the loading and empty views. Dismiss creation with Escape, reopen it and submit a blank name. Verify focus moves to the invalid field.
3. Create a disposable monitor, copy the heartbeat URL, reveal it and hide it. All four browsers confirmed copy feedback. Chrome and Edge also compared clipboard contents to the owner response without logging the token.
4. Send three external heartbeats and wait for automatic receipt and Healthy updates. Reduce the interval to one second with zero grace. Wait for an ongoing incident. Restore the interval, send a recovery signal, refresh manually and confirm resolution.
5. Return 503 for incident reads through the retry. Verify the cached incident and warning, then restore the route and refresh. Edit the name, send another heartbeat and keep the draft open through a poll. Save, return to the dashboard, delete via the actions menu and verify history returns 404. Sign out and check for 401.
6. Check the landing page, login, dashboard, details and all three dialogs at 360, 390, 768, 1024, 1440 and 1920 CSS pixels. No horizontal document overflow occurred at those widths. The seven desktop axe scans per browser returned no violations. Touch emulation on Firefox uses viewport resizing without Playwright mobile mode. These runs do not cover physical devices or Safari on Apple hardware.

### Additional responsive findings

- At 640 × 360 the circuit background added 2px of horizontal overflow in Firefox and WebKit. The grid now stays within its container. At 320px the result label covered the heartbeat peak. The smaller drawing and tighter node padding leave the trace visible.
- A WebKit outside tap left the navigation open when focus stayed on the trigger. An outside pointer press now closes the menu while keyboard dismissal remains available.
- After these fixes, repeated the public page checks in all four browsers at widths 320, 360, 390, 480, 481, 640, 641, 768, 812, 844, 1024, 1440 and 1920. The targeted rerun used the rebuilt static assets and an anonymous session fixture. No page overflow or clipped controls were detected. Outside-tap dismissal, reopening the menu, Demo navigation, simulated failure and recovery passed. Axe reported no violations on the 390px demo.
- Both simulated OAuth denials used the registered localhost callback paths, retained the creation intent, displayed retry guidance and left protected reads unauthorized. No provider credentials were used in the cancellation checks.

Frontend lint, production build and backend type checking passed. The opt-in Bun suite passed both tests with 81 assertions. See [live OAuth](#live-oauth-procedure) for the provider results.

## Earlier redesign regression checks

### Latest 50 receipts

Use a disposable monitor with the default five-minute interval. Keep the details page open and send requests from a separate test client. Avoid printing the private URL or recording it in screenshots.

1. Send two POSTs separately. Require HTTP 200 for both. After each, read the owner-only heartbeat API and save the newest record ID. These give two distinct boundaries for the cutoff.
2. Send seven batches of seven parallel POSTs to that same URL. Wait for each batch before starting the next. Require all 49 responses to return 200. Do not retry ambiguous writes when testing this exact count.
3. Allow automatic updates during the batch. After the last POST, wait for any ongoing reads to finish, then click **Refresh** and wait for the three requests to settle.
4. Compare the response at `GET /api/monitor/:id/heartbeats` with the rendered list. Expect 50 distinct IDs in nonincreasing receipt order. The first ID must be absent and the second must be the last row. The newest timestamp should equal the monitor's `lastPingedAt`.
5. Compare every receipt's ISO timestamp to its list item's `time[datetime]` in order. Check for 50 Received labels and 50 timeline marks. Marks can overlap for simultaneous events.
6. Scroll to the oldest row at 360, 390, 768, 1024 and 1440 CSS pixels. Check document width against viewport width. Finish by deleting the monitor and verifying the 404 response for its history.

### Browser test environment

The temporary Playwright Core harness used the production frontend build on port 33082, the Express API on port 33081, an isolated MongoDB database, the real worker with a one-second delay and separate browser contexts. The test substituted GitHub provider responses, then used Better Auth for callback processing and session cookies. No provider credentials were used in this browser matrix.

The workflow exercised the interactive demo, protected-route redirect, sign-in, reload, monitor creation, the receipt cutoff above, detection after reducing the interval, recovery after a new signal, editing, deletion and sign-out. Signed-out API requests returned 401. The test ran on Windows. WebKit engine coverage is distinct from Safari on Apple hardware.

### Browser results

| Browser or engine | UI workflow | 51 signals and latest 50 | Width checks |
| --- | --- | --- | --- |
| Chrome 159.0.8154.112 | Passed | Passed | Passed |
| Firefox 162.0.1 | Passed | Passed | Passed |
| WebKit 27.2 | Passed | Passed | Passed |
| Edge 159.0.4402.55 | Passed | Passed | Passed |

The first WebKit attempt stopped because its Playwright adapter rejected a synthetic HTTP 302. Changing the temporary provider fixture to return a page that navigated to the same callback fixed the harness. WebKit and Edge passed with this fixture. The redirect compatibility issue required no application change. The interrupted high-volume check from the redesign was successfully repeated in all four browsers. Temporary databases were removed. Frontend lint and the TypeScript/Vite build passed.

### Live OAuth procedure

Use the local frontend on port 5173 and API on port 3000 with matching trusted origins and registered callback URLs. In separate clean browser sessions, select Google and GitHub. Complete the provider prompts manually with an authorized test account. Require a return to the dashboard, a persistent session after reload, successful sign-out and a redirect to login when reopening the protected dashboard. Reaching a provider page alone verifies only the outbound leg. Never save callback URLs, authorization codes, tokens or cookies in results.

**Premium dark follow-up — incomplete.** In separate interactive Chrome sessions the production build reached the real Google and GitHub authorization pages. Neither flow returned to the app during the four-minute callback wait. The windows closed and the isolated test database was removed. An account holder must complete the provider prompts to verify a successful live callback, reload, sign-out and protected-route redirect. This timeout does not establish a provider or application defect.

**Earlier live result — incomplete.** The local app opened the real Google and GitHub authorization pages in separate interactive Chrome contexts. Both five-minute waits ended on the provider domains without an authenticated return. The test windows closed. Account authentication and consent require the account holder. Successful live callbacks, session persistence and logout remain unverified for both providers. The browser matrix above used a simulated provider.

### OAuth cancellation

In clean Chrome sessions on the local development ports, intercept each outbound authorization navigation and simulate a provider return with the original state and an access_denied error. Keep the actual local Better Auth callback and login UI. Begin at `/login?create=1`.

Both providers used the expected callback paths. The UI originally showed a raw error code. After the message change, both cases passed the retry guidance assertion, retained the creation flag, enabled the sign-in button again and returned 401 from the monitor API. These were simulated denials. No successful token exchange is implied.

## Notification checks

Use a dedicated Redis instance and a disposable MongoDB test environment. Do not use production queues. Run from the repository root in PowerShell with Docker Desktop running.

### Selected CodeZero verification

The notification test file was executed twice from `backend/`:

```powershell
bun test tests/notifications.test.ts
```

Without `TEST_REDIS_URL`, this run passed 6 tests, skipped 1 real BullMQ
integration test and recorded 49 assertions.

```powershell
$env:TEST_REDIS_URL = "redis://127.0.0.1:6379"
bun test tests/notifications.test.ts
```

With a dedicated local Redis endpoint, the run passed all 7 tests with 58
assertions. The real BullMQ test covered duplicate enqueueing, temporary
failure, retry, invalid jobs, retry exhaustion and draining. The first and
second executions were repeated runs of the same test file; they are not
distinct test cases. The selected CodeZero evidence is recorded in
[CODE0_USAGE.md](CODE0_USAGE.md).

```powershell
$env:REDIS_HOST_PORT = "36379"
docker compose -p cron_notification_checks up -d --wait redis
docker compose -p cron_notification_checks exec -T redis redis-cli CONFIG GET appendonly maxmemory-policy
Set-Location backend
bun run typecheck
bun build src/index.ts --target=bun --packages=external --outfile=$env:TEMP/incident-build.js
bun test
$env:TEST_REDIS_URL = "redis://127.0.0.1:36379"
$env:RUN_INCIDENT_DB_TESTS = "1"
bun test
Remove-Item Env:RUN_INCIDENT_DB_TESTS,Env:TEST_REDIS_URL
Set-Location ..
docker compose -p cron_notification_checks stop redis
Remove-Item Env:REDIS_HOST_PORT
```

[Notification tests](../backend/tests/notifications.test.ts) use injected owners and providers, a local SMTP 421 response and an unavailable loopback Redis endpoint. The opt-in worker suite generates a random prefix, uses short test-only retry delays and removes just its own queue. It covers duplicate IDs before and after completion, temporary failure, exhaustion, invalid IDs, sanitized failure text and shutdown during processing. [Incident tests](../backend/tests/incidents.test.js) use real MongoDB with mocked sessions and enqueue failures. They check quiet first and repeated receipts, repeated scans, races, legacy defaults, preference ownership, repair and continued monitoring after publication failures.

### Controlled browser and delivery check

1. Follow [setup](features/notifications.md) against isolated services. Use a verified test identity and an authenticated SMTP capture server with no external relay. For a loopback receiver on a nonstandard port, configure test credentials and disable required STARTTLS only for that local test. Keep the server's captured messages private.
2. Create a short-interval disposable monitor. Check that the email checkbox starts checked. Send a first heartbeat and expect healthy status with no mail.
3. Stop sending heartbeats. Wait past interval, grace and one scan. Check the open incident and a single DOWN mail. Repeat a scan and check that no duplicate appears.
4. Send another heartbeat. Check the resolved incident and one RECOVERED message. Compare UTC timestamps and detected duration with stored values. Inspect HTML and text and verify no private heartbeat link. Verify the authenticated details link uses the right monitor.
5. Disable using Edit Monitor at mobile width, save and reload. Repeat downtime and recovery. Expect incident history to advance with no additional jobs. Re-enable and check that past events stay quiet.
6. In a disposable setup stop only the test Redis service. Confirm a new transition persists and publication fails promptly. Start Redis and check that a fresh event completes. A health check alone cannot prove worker recovery. Never clear a shared queue. Stop local test services after checking logs.

### Observed results

Default backend run passed 7 tests with 2 opt-in skips. With MongoDB and Redis enabled all 9 passed with 162 assertions. Backend type checking, bundling, frontend lint and production build passed. Compose reported appendonly yes and noeviction. Separate restart probes completed a fresh job on two consecutive reruns. An earlier test exposed a stalled fetch after reconnect. Disabling automatic command replay and shortening the worker infrastructure retry delay fixed the reproduction.

A temporary Playwright harness used Chrome 159, a simulated GitHub provider with the real local Better Auth callback, random MongoDB database, one-second scan schedule, dedicated Redis database and local authenticated SMTP capture. At 1440×900 the first receipt produced no email. The real worker opened an incident and submitted DOWN. Recovery resolved the incident and submitted RECOVERED. The receiver accepted two multipart emails for the test owner. At 375×667 the saved off preference survived reload without horizontal overflow. The next down and recovery left the count at two. The disposable MongoDB database was removed. This exercise did not test external SMTP, production TLS negotiation, inbox placement or successful live OAuth. A separate live OAuth retry ended before either provider returned.
