# ADR-008 · Independent recent history queries

## Status

Accepted for the MVP. [ADR-009](ADR-009-ui-synchronization-strategy.md) supersedes the original restriction on polling. Independent history keys and manual refresh remain in use.

## Context

Users need recent signals and incidents alongside configuration and status.

## Requirements and constraints

Protect ownership, keep the details layout, show local times and avoid network polling.

## Alternatives considered

- Embedding history in details saves requests but makes a secondary failure hide essential state.
- Polling or paginated timelines improve freshness or depth but increase load and interaction complexity.

## Selected approach

Use separate owner-checked latest-50 endpoints with narrow projections, no-store responses and independent TanStack Query keys. Refresh all three from one button.

## Reasoning

The bound keeps rendering predictable. A common monitor key prefix lets deletion cancel and remove all detail data. Session changes clear the query client.

## Implementation

Codex shared the authorization handler to prevent access rules drifting. Use inline history retries and preserve cached details with a warning on transient refresh errors. Authentication, authorization and missing-resource errors hide the details. Calculate local durations at render rather than maintain a timer.

See backend/src/controllers/monitor.controller.ts, frontend/src/hooks/useMonitors.ts and frontend/src/pages/MonitorDetailsPage.tsx.

## Trade-offs

Three independent requests can observe different instants. Durations age until rerender. Local time avoids manual conversion.

## Failure scenarios and limitations

Transient inconsistencies may appear during writes. Older retained rows are outside the UI window.

## Future improvements

Consider cursor pagination and a consistent snapshot if long-history investigations become necessary.

## Interview discussion

Why is a monitor ID alone in the cache key safe only with session cleanup?
