# Interface guide

Start with the [design system](DESIGN_SYSTEM.md), then follow the [public page](LANDING_PAGE.md), [simulation](PRODUCT_DEMO.md) and [monitor workspace](DASHBOARD.md). The [audit](ACCESSIBILITY_AND_UX.md) records checks and limitations.

The brief required a light-first interface, preservation of system dark mode, a local demonstration, authenticated monitoring, manual refresh and the existing API. The choices below and in the linked design notes are Codex implementation decisions within those requirements.

## Design process

1. UI/UX Pro Max supplied the initial SaaS design-system search, the focused flat-design search and React route-loading guidance. The initial glass treatment conflicted with the product constraints. The second search supported solid surfaces and restrained interactions.
2. Frontend Design guided the hierarchy and the choice to make the heartbeat itself the main visual. A static mock dashboard would show more rows but leave the cause of an incident unexplained.
3. Web Design Guidelines supplied the bundled code audit checklist. Browser checks supplemented that static review.

The project keeps its React Router routes, React Hook Form, Zod, Radix components and TanStack Query. No backend contract changes are needed. [ADR-008](../decisions/ADR-008-history-ui.md) describes independent histories. [ADR-009](../decisions/ADR-009-ui-synchronization-strategy.md) subsequently added polling and a detail timestamp.
