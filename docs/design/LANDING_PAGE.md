# Public page

The root route previously redirected into the protected workspace. It now introduces monitoring to developers who already have a scheduler. The dashboard remains at /dashboard and the existing login route still handles provider errors.

## Reading order

1. The masthead links to setup, capabilities, simulation, the repository and account entry. At 820px or below a disclosure keeps creation visible and supports Escape.
2. The centered headline and two actions lead to a custom circuit. A script sends an HTTP POST through the monitor chip, producing a Healthy result. Parallel traces, pins and an inset pulse mark express the path. The diagram remains readable with motion disabled and has a text caption.
3. Four static examples share the authenticated status component. Mobile rows move timing into secondary text. This avoids shrinking a desktop screenshot and never reads owner data.
4. The missed-run explanation sits beside the [interactive simulation](PRODUCT_DEMO.md). The simulated clock makes the grace period and detection delay explicit.
5. The numbered sequence connects configuration, a shell command with a placeholder token and detection. The last section covers actual histories and use cases, then offers monitor creation.

A split hero with interactive controls made the first screen compete for attention. The chosen vertical layout separates the mechanism, example output and experiment. The simulation sits farther down, so the header links directly to it. The illustration explains one successful path and cannot represent an actual job.

## Navigation and loading

Sign in opens the normal login flow. Creation links carry a fixed create=1 flag through the OAuth callback. This opens the existing dialog rather than accepting arbitrary redirect URLs or writing a monitor before submission. Cancel clears the flag. Returning users can enter the dashboard directly.

React.lazy splits protected routes to keep form and dialog code outside the initial public bundle. First entry into the workspace needs another chunk. A session skeleton covers that load. A static description, favicon, title and Open Graph tags identify the public product. Non-root routes set a private-page title and noindex after React starts. Static hosting still serves one HTML shell to crawlers without JavaScript. A server-rendered metadata strategy would require changes outside this visual redesign.
