# Interface guide

Start with the [design system](DESIGN_SYSTEM.md), then follow the [public page](LANDING_PAGE.md), [simulation](PRODUCT_DEMO.md) and [monitor workspace](DASHBOARD.md). The [audit](ACCESSIBILITY_AND_UX.md) records checks and limitations.

The approved direction is a monochrome dark interface for developers. The public page emphasizes how a signal reaches a monitor. The authenticated views emphasize current health, then evidence and actions. This direction supersedes the earlier light-first design.

## References and process

Reviewed the public [Vercel](https://vercel.com/) and [Better Stack](https://betterstack.com/) pages in Chrome. Vercel's strong type, open space and single graphic informed the hero. Better Stack's compact navigation and carefully separated product surfaces informed the workspace. The private dashboards were outside this review. The pulse mark, circuit, text and layouts are original.

1. UI/UX Pro Max supplied a dense dark dashboard recommendation and shadcn dialog guidance. The status strip and table fit the product. The approved monochrome palette and Geist pairing took precedence over the generated blue surfaces, green actions and Fira fonts.
2. Frontend Design informed a single focal graphic and a more compact workspace. The diagram shows the path of a real operation. The labeled examples and simulation stay separate from private data.
3. Web Design Guidelines supplied the bundled audit rules for keyboard interaction, semantics, typography, motion, layout and loading behavior. See the audit for browser results.

The project keeps its React Router routes, React Hook Form, Zod, Radix components and TanStack Query. No backend contract changes are needed. [ADR-008](../decisions/ADR-008-history-ui.md) describes independent histories. [ADR-009](../decisions/ADR-009-ui-synchronization-strategy.md) subsequently added polling and a detail timestamp.
