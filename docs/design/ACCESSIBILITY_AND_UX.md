# Accessibility and interaction review

## Premium dark review

Reviewed the public page, authentication, protected views and dialogs using the installed Web Design Guidelines snapshot, UI/UX Pro Max checklist, browser keyboard checks and axe-core. The first screenshot pass covered composition and density. The next pass checked terminal sizing, type, borders, focus, controls and history layout at narrow widths. A further browser run verified the accessible account name.

### Findings addressed

- pages/landing.css:39 and :133 — the diagram sizing rule also enlarged the terminal icon and clipped its label. Limit sizing to the direct SVG and check the node bounds at phone widths.
- pages/LandingPage.tsx:30 — mobile preview dropped timing information. Place interval and last receipt under the primary labels.
- components/layout/AppHeader.tsx:58 — the account trigger's explicit accessible name mismatched the visible text. Use its own content with a screen-reader hint.
- pages/MonitorDetailsPage.tsx:146 — announce a changed health state with a contextual status region. Keep the recurring synchronization clock outside it.
- components/monitors/RecentHeartbeats.tsx:70 — compact the rows and retain keyboard scrolling and a text alternative for every mark.

### Current verification

- Headless Chrome 159 on Windows, production bundle, reduced motion, simulated GitHub responses, real Better Auth callbacks, isolated MongoDB and a one-second worker delay. The temporary Playwright Core and axe tooling is outside the repository. Test screenshots use masked URLs.
- Checked document width on the landing page, login, dashboard, details and create, edit and delete dialogs at 360, 390, 768, 1024, 1440 and 1920 CSS pixels. No horizontal page overflow. Final automated axe scans at 1440px returned zero violations in these seven states.
- Verified skip-link focus, keyboard menu activation, Escape dismissal, first invalid field focus, session reload, protected redirect, sign-out, monitor creation and editing, clipboard equality, reveal and hide, a delayed loading state, empty dashboard, external heartbeat, automatic Healthy and Down transitions, ongoing and resolved periods, manual refresh and confirmed deletion. A 503 on incident reads preserved the previous incident through retry and recovered on refresh. A draft survived polling. The local simulation completed miss, recovery and reset without monitor requests.
- Frontend lint and production build, backend type checking and both opt-in test files passed with 81 assertions. Temporary databases were removed. The initial Chrome run did not test live provider sign-in, other engines, physical devices or screen-reader speech. See the [follow-up browser matrix](../TESTING.md#premium-dark-browser-regression) for cross-browser coverage, the 640px overflow and WebKit touch fixes, and provider test results. Automated results do not establish full accessibility conformance.

## Earlier light-first redesign

The following notes describe the earlier implementation. Historical locations and results apply to that version.

### Method

Reviewed frontend components against the installed Web Design Guidelines snapshot and the UI/UX Pro Max critical checks. Inspected Chrome screenshots and exercised the production build against isolated Express, Better Auth, worker and MongoDB instances. Temporary Playwright Core and axe-core tooling stayed outside the project. The browser supplied test GitHub responses. No real OAuth account or public monitor data was used.

### Findings and fixes

Locations refer to frontend/src at the time of review.

- pages/LandingPage.tsx:32 — added skip navigation, disclosure state, Escape dismissal and focus return.
- components/layout/AppHeader.tsx:40 — added workspace skip link and current destination indication.
- components/ProductDemo.tsx:57 — announce simulated receipt and incident changes without animation or focus movement.
- components/ui/dialog.tsx:20 and components/ui/alert-dialog.tsx:18 — cap height and scroll content so small viewports retain access to actions.
- components/monitors/MonitorForm.tsx:104 — explicit field descriptions, number input modes, inline errors, submit feedback and a dirty-form unload warning. Native dismissal of the dialog can still discard a draft.
- components/monitors/HeartbeatUrl.tsx:13 — announce copy feedback and conceal the token across both command examples.
- components/RefreshButton.tsx:6 — the longer busy label moved Delete onto a second line. Keep the label stable, mark busy and rotate the icon only when motion is permitted.
- pages/MonitorDetailsPage.tsx:45 — a fresh detail view could return to a stale Pending count. Mark only the summary query stale, then verify the updated row on return.
- components/monitors/RecentHeartbeats.tsx:15 — provide local endpoint timestamps and an accessible receipt list. No missed-signal or uptime inference.

### Verification

The temporary axe-core checks reported no violations under the selected WCAG 2.0, 2.1 and 2.2 A/AA tags on the tested public, login, dashboard, create, pending, healthy, down and deletion states. Public and healthy detail states were also checked in dark mode. Keyboard checks covered the initial skip link, mobile navigation dismissal, the monitor actions menu and dialog dismissal. Reduced motion was emulated. A delayed history response verified that Refresh and Delete stayed aligned.

- Tested the public page, create dialog, monitor list and details at 360, 390, 768, 1024 and 1440 CSS pixels. Checked for horizontal overflow. The complete browser workflows ran at 390 and 1440 pixels.
- Verified setup links, section navigation, demo miss, recovery and reset, OAuth callback with simulated provider, session reload, form validation, CRUD, masked reveal and copy, manual refresh, delayed and failed requests, retry, logout, restricted navigation and two incident cycles. Checked that demo interactions made no monitor or ingestion requests.
- Inspected populated and empty states, loading, failures, pending, healthy and down monitors, sign-in and creation, edit and deletion dialogs. A mobile test initially targeted the hidden desktop link. The corrected check uses the visible link role.
- A desktop run confirmed 51 accepted signals produced 50 displayed receipts. A repeat hit a MongoDB DNS failure during the burst. After cleanup, shorter full-flow runs used four receipts before the downtime checks. The [cross-browser rerun](../TESTING.md#browser-results) subsequently passed the complete 51-signal cutoff test in Chrome, Firefox, WebKit and Edge.
- Frontend lint, TypeScript and the Vite build passed. Backend type checking and the opt-in MongoDB suite passed with 81 assertions. The isolated databases were removed.

### Limits

Automated checks cannot verify the full assistive experience. Physical phones, screen-reader speech, Safari on Apple hardware and production crawler handling remain unverified. See [live OAuth verification](../TESTING.md#live-oauth-procedure) for provider coverage. Test with keyboard navigation, screen readers, zoom and real provider credentials before a production release.
