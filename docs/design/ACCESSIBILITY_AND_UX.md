# Accessibility and interaction review

## Method

Reviewed frontend components against the installed Web Design Guidelines snapshot and the UI/UX Pro Max critical checks. Inspected Chrome screenshots and exercised the production build against isolated Express, Better Auth, worker and MongoDB instances. Temporary Playwright Core and axe-core tooling stayed outside the project. The browser supplied test GitHub responses. No real OAuth account or public monitor data was used.

## Findings and fixes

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

## Verification

The temporary axe-core checks reported no violations under the selected WCAG 2.0, 2.1 and 2.2 A/AA tags on the tested public, login, dashboard, create, pending, healthy, down and deletion states. Public and healthy detail states were also checked in dark mode. Keyboard checks covered the initial skip link, mobile navigation dismissal, the monitor actions menu and dialog dismissal. Reduced motion was emulated. A delayed history response verified that Refresh and Delete stayed aligned.

- Tested the public page, create dialog, monitor list and details at 360, 390, 768, 1024 and 1440 CSS pixels. Checked for horizontal overflow. The complete browser workflows ran at 390 and 1440 pixels.
- Verified setup links, section navigation, demo miss, recovery and reset, OAuth callback with simulated provider, session reload, form validation, CRUD, masked reveal and copy, manual refresh, delayed and failed requests, retry, logout, restricted navigation and two incident cycles. Checked that demo interactions made no monitor or ingestion requests.
- Inspected populated and empty states, loading, failures, pending, healthy and down monitors, sign-in and creation, edit and deletion dialogs. A mobile test initially targeted the hidden desktop link. The corrected check uses the visible link role.
- A desktop run confirmed 51 accepted signals produced 50 displayed receipts. A repeat hit a MongoDB DNS failure during the burst. After cleanup, shorter full-flow runs used four receipts before the downtime checks. The [cross-browser rerun](../TESTING.md#browser-results) subsequently passed the complete 51-signal cutoff test in Chrome, Firefox, WebKit and Edge.
- Frontend lint, TypeScript and the Vite build passed. Backend type checking and the opt-in MongoDB suite passed with 81 assertions. The isolated databases were removed.

## Limits

Automated checks cannot verify the full assistive experience. Physical phones, screen-reader speech, Safari on Apple hardware and production crawler handling remain unverified. See [live OAuth verification](../TESTING.md#live-oauth-procedure) for provider coverage. Test with keyboard navigation, screen readers, zoom and real provider credentials before a production release.
