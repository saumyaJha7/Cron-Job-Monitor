# Design decisions

The incident specification sets the architecture. The implementation sections distinguish choices Codex made within those constraints. Earlier decisions remain in the [historical record](decisions/pre-incidents.md).

- [ADR-001 · Separate receipts and downtime periods](decisions/ADR-001-history-storage.md)
- [ADR-002 · History lookup and one open incident](decisions/ADR-002-incident-indexes.md)
- [ADR-003 · Detection, recovery and legacy timestamps](decisions/ADR-003-transition-time.md)
- [ADR-004 · Conditional transitions replace bulk writes](decisions/ADR-004-worker.md)
- [ADR-005 · Serialize writes per monitor](decisions/ADR-005-mutex.md)
- [ADR-006 · Monitor authority and eventual repair](decisions/ADR-006-repair.md)
- [ADR-007 · Independent history cleanup](decisions/ADR-007-deletion.md)
- [ADR-008 · Independent recent history queries](decisions/ADR-008-history-ui.md)
- [ADR-009 · Automatic UI refresh](decisions/ADR-009-ui-synchronization-strategy.md)
- [ADR-010 · Queue and deployment](decisions/ADR-010-notification-queue.md)
- [ADR-011 · Snapshots, ownership and channel strategies](decisions/ADR-011-notification-contracts.md)
- [ADR-012 · Publication, retries and delivery](decisions/ADR-012-notification-delivery.md)

## Changes to previous decisions

- Independent database clients, Better Auth sessions, strict configuration validation, ownership checks, fixed intervals, manual refresh, heartbeat TTL and recursive scheduling remain in force.
- ADR-004 supersedes bulk timeout updates. ADR-005 replaces the single token update with locked revalidation. ADR-007 replaces unlocked cleanup.
- ADR-001 and ADR-006 implement the previously deferred incident lifecycle. The historical limitations list is replaced by [current limitations](KNOWN_LIMITATIONS.md).
