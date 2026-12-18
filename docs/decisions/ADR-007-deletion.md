# ADR-007 · Independent history cleanup

## Status

Accepted for the MVP

## Context

MongoDB references do not cascade. A concurrent heartbeat could otherwise insert after cleanup.

## Requirements and constraints

Only the owner may delete. Preserve successful deletion even if one child collection fails.

## Alternatives considered

- Deleting history first reduces orphans but risks destroying an existing monitor’s records.
- Transactional deletion gives atomic cleanup but couples the primary outcome to both secondary writes.

## Selected approach

Under the shared lock delete the ownership-scoped monitor, then independently remove receipts and incidents.

## Reasoning

Parent-first removal immediately revokes access and makes unknown IDs safe. Separate catches ensure one failure cannot skip the other.

## Implementation

Codex chose sequential attempts over concurrent cleanup for predictable order and distinct errors. Both queries use the monitor prefix.

See backend/src/controllers/monitor.controller.ts.

## Trade-offs

Deletion holds the lock for two extra operations.

## Failure scenarios and limitations

Receipts eventually expire. Incident orphans can survive indefinitely and open orphans may be revisited each scan. External writers are uncoordinated.

## Future improvements

Add durable deletion records or an audited orphan sweep if erasure guarantees are required.

## Interview discussion

Why would returning 500 after successful parent deletion mislead the client?
