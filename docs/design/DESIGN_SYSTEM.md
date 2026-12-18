# Design system

## Visual language

Recurring heartbeats provide the main visual motif. The logo, simulation and recorded receipt marks have different roles. Only the simulation uses illustrative pulses. Flat neutral surfaces keep status easy to scan. A single demonstration panel gets a soft shadow to separate it from the timing grid. Blur, promotional badges and decorative charts would distract from the job state.

| Token | Light | Dark | Purpose |
| --- | --- | --- | --- |
| card | #ffffff | #121d30 | Reading surface |
| background | #f7f9fc | #0b1220 | Workspace |
| foreground | #101b31 | #eef4ff | Main text |
| muted-foreground | #506079 | #b4c2d8 | Labels and instructions |
| primary | #2155db | #98b8ff | Actions and focus |
| good | #08754f | #66e3b1 | Healthy and resolved |
| destructive | #bc2739 | #ff99a3 | Down, ongoing and deletion |
| pending | #905400 | #ffc374 | Awaiting first signal and cautions |

Blue distinguishes actions from operational health. Choosing green as the main action color risked implying success. Status uses text and, for monitors, distinct icons. A green Received label confirms receipt only. The system color preference selects the existing two themes.

## Typography and layout

Plus Jakarta Sans Variable gives headings and dense data a consistent shape across platforms. A system-only stack was lighter but changed line lengths across devices. Fontsource adds one local font dependency with swap behavior and a system fallback. Only technical strings, simulated times and command samples use monospace. Real timestamps and numeric values use tabular digits. The hero scales up to 66px. Workspace titles use 28px, section titles 16–18px and compact metadata 12–14px.

Use 4px increments, typically 8px within a control, 16–24px inside sections and 24px between workspace groups. Public content caps at 1160px. The workspace caps at 72rem. Below 1024px, use monitor cards and stack histories. The hero stacks at 960px, navigation collapses at 840px and mobile controls grow at small widths or on coarse pointers.

## Components and interaction

Reuse the existing button, card, input, dialog, menu and skeleton primitives. Radix retains focus management. Keep native selects for familiar keyboard and mobile controls. The cost is platform-specific rendering. Lucide icons accompany labels. Local CSS handles hover, focus and section navigation. Reduced motion disables animations, smooth scrolling and transitions. No animation dependency or autoplay is needed.

Tailwind scans the src tree so skill documents do not generate unrelated styles. Core semantic variables live in frontend/src/index.css. Public presentation rules live in pages/landing.css. This separates the public layout from operational components without creating a second theme.
