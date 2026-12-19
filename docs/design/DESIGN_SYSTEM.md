# Dark design system

## Color and surfaces

Use a single dark color scheme across public, login and protected pages. The theme metadata and native form controls follow that decision. The previous automatic light variant is retired. This gives the product a predictable hierarchy at the cost of a light-mode option.

| Role | Value | Application |
| --- | --- | --- |
| Background | #080808 | Canvas and command wells |
| Card / muted | #111111 / #1c1c1c | Reading surfaces and table headings |
| Border / input | #2b2b2b / #686868 | Quiet dividers and stronger control boundaries |
| Foreground / muted text | #fafafa / #a6a6af | Titles, labels and descriptions |
| Primary | #fafafa on #080808, inverted for filled controls | Actions and focus |
| Healthy / down | #50dc89 / #ff7878 | State dots and text |
| Pending | #b1b1ba | Waiting or neutral state |

Using green for every primary button would compete with health indicators. White actions work across all states. Red also identifies an explicitly confirmed deletion. Amber marks the private URL warning. The neutral receipt marks represent observations only.

## Type and spacing

Geist Variable handles interface text, with system sans-serif fallback. Geist Mono Variable handles commands, intervals and timestamps, with Consolas and generic monospace fallbacks. Local Fontsource files swap into place and the Latin sans face is preloaded. Two variable faces add transfer cost but stabilize alignment across platforms. Numeric values use tabular figures.

Use a 4px grid with 8px control gaps, 16–24px workspace padding and 6–8px radii. The public column caps at 1160px. The headline scales to 88px. Protected pages use a 76rem container, 26px titles and 12–14px operational text. At widths below 1024px, tables give way to labeled monitor cards and histories stack.

## Interaction

Shared Tailwind primitives use 1px borders and restrained elevation. Lucide icons use a consistent stroke and usually sit beside text. Radix handles menu and dialog keyboard behavior. Dialogs cap height at 90dvh and scroll internally. Native selects preserve platform behavior. Form fields use explicit labels, inline errors and visible focus.

Most state transitions last 150ms. A single packet moves on the diagram once. No information depends on motion. Reduced motion disables transitions, animations and smooth scrolling. The core tokens live in frontend/src/index.css. Public layout rules live in pages/landing.css.
