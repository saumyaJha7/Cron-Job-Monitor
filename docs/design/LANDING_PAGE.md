# Public page

The root route previously redirected into the protected workspace. It now introduces monitoring to developers who already have a scheduler. The dashboard remains at /dashboard and the existing login route still handles provider errors.

## Reading order

1. Navigation provides setup, features, the actual origin repository and account entry.
2. The headline names the problem. A short explanation gives the mechanism. The adjacent demo makes the change from received signals to downtime observable.
3. Backups, reports, synchronization and maintenance illustrate what silence can mean.
4. Three connected steps show configuration, a shell example with a placeholder token and the health sequence. The command uses conditional execution so a failed script does not send its success signal.
5. Timing, receipt history and incidents explain existing capabilities. The final action returns to creation.

A split hero keeps the explanation visible during interaction. A full dashboard screenshot would shrink text on phones and could reveal private data. The single-monitor preview trades breadth for legibility. The narrow layout stacks the demo below the action.

## Navigation and loading

Sign in opens the normal login flow. Creation links carry a fixed create=1 flag through the OAuth callback. This opens the existing dialog rather than accepting arbitrary redirect URLs or writing a monitor before submission. Cancel clears the flag. Returning users can enter the dashboard directly.

React.lazy splits protected routes to keep form and dialog code outside the initial public bundle. First entry into the workspace needs another chunk. A session skeleton covers that load. A static description, favicon, title and Open Graph tags identify the public product. Non-root routes set a private-page title and noindex after React starts. Static hosting still serves one HTML shell to crawlers without JavaScript. A server-rendered metadata strategy would require changes outside this visual redesign.
