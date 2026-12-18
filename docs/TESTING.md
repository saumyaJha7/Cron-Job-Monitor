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

The first test command runs the mutex test and skips database work by default. The opt-in suite creates a random inc_ database and checks its name before dropping it in finally. A hard interruption can bypass cleanup. Run in a separate test process. The suite checks real anonymous rejection, then substitutes test session identities for owner and stranger. It never starts the recurring worker. It invokes the same scan directly.

From frontend run `bun run lint` and `bun run build`. There is no dedicated backend build script. The command above checks bundling with package imports external.

## Reproduce the browser flow

1. Run `bun run dev` in each package with the client origin and OAuth callbacks configured. Sign in and create a disposable monitor with a short interval and zero grace. Confirm empty histories.
2. Use the displayed POST command once. Refresh and confirm Healthy, one receipt and zero incidents. Keep the URL private.
3. Wait beyond the deadline plus a full scan. Refresh for Down and one Ongoing period. Refresh again after another scan. There should still be only one period.
4. POST again and refresh. Check Healthy, a second receipt and a Resolved period. Compare local start and end times with the displayed duration. Repeat the outage and recovery. Verify the first end time remains unchanged.
5. Throttle or block just the incidents request in a test browser. Verify loading or retry while details and receipts remain usable. Restore access and retry. Check narrow and wide viewports.
6. Record the disposable monitor ID. Cancel deletion once, then confirm. Reopen its link and check 404. In MongoDB use the saved ObjectId to count matching rows in heartbeats and incidents. Both should be zero. Sign out and verify a direct details URL redirects to login.

## Race and failure coverage

The database test intercepts completed Mongoose queries and uses promises to pause and resume specific boundaries. It inserts a receipt or interval edit after candidate selection, delays token lookup across detection or deletion, and starts recovery or deletion while the worker holds the lock. Parallel POSTs must leave lastPingedAt equal to the maximum receipt. A standalone queue test checks key normalization, isolation, failure release, order and cleanup.

Scoped method replacements inject failures and restore the originals. Expect sanitized errors for deliberately failed writes. Verify down survives a failed insert, healthy survives a failed resolution and the next scan repairs each case. Legacy, stale and pending records are seeded only in the disposable database. Test both cleanup directions, including the inaccessible orphan left after an incident cleanup failure.

## Results from this implementation

The final opt-in run passed both test files with 81 assertions and no failures. Default mode passed the mutex test and skipped the database suite as intended.

- Backend type checking and Bun bundling passed. Frontend lint and TypeScript/Vite build passed with a JavaScript chunk-size warning.
- Real MongoDB listIndexes checks confirmed the history and partial unique indexes in an isolated database. Duplicate open insertion returned 11000. The test also checks resolved rows, separate monitors, session rejection, owner scope, response projection, ordering and the 50-row limit.
- An initial 90-second integration run timed out and another stalled on the promise matcher. The test now captures the duplicate error directly. An additional mock returned a rejected promise where Mongoose expects a chainable query. It now throws synchronously at that boundary. Temporary databases from interrupted runs were removed.
- A temporary Playwright Core harness ran the production frontend in headless Chrome on isolated ports after the default API port was occupied. It exercised Better Auth callbacks with simulated GitHub responses, reload, sign-out and sign-in, creation, editing, cancellation, deletion, heartbeat refresh, delayed and failed requests, retry, two downtime/recovery cycles per viewport, and database cleanup. Full flows used 1440 and 375 CSS pixels. Additional details-page overflow checks used 320, 390, 430, 640, 768 and 1024 pixels. The harness used a 650 ms scan delay. Browser automation was temporary and is not a package dependency.
- Live Google and GitHub sign-in, physical mobile devices, long-term expiration, forced process crashes and production index inspection were outside these isolated checks. No claim of multi-process serialization is made.
