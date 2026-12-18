# ADR-003 · Detection, recovery and legacy timestamps

## Status

Accepted for the MVP

## Context

The configured deadline can pass between scans. Requests can also wait while the worker acquires a lock.

## Requirements and constraints

Use actual detection time and preserve every accepted receipt. Durations must stay nonnegative.

## Alternatives considered

- Backdating to the deadline estimates missing time but implies a transition before the worker observed one.
- Using updatedAt avoids a field but an edit or repeated receipt destroys the evidence of recovery.

## Selected approach

Set statusChangedAt in the atomic status write only on transitions. Start at detection. Resolve at recovery receipt in ordinary operation.

## Reasoning

The latest transition survives unrelated writes. No backfill is more honest than assigning creation or edit dates to existing records.

## Implementation

Codex chose the later of receipt and previous transition for recovery over substituting lock-release time, which adds queue latency. The resolution update uses MongoDB $max against startedAt. The receipt remains unchanged for history and $max on lastPingedAt.

See backend/src/models/monitor.model.ts, backend/src/controllers/heartbeat.controller.ts and backend/src/services/incident.service.ts.

## Trade-offs

A queued signal can yield zero detected seconds. Legacy null or absent times remain unknown until a real change.

## Failure scenarios and limitations

Downtime excludes detection delay. Clock changes can distort reconstructed times. A single timestamp loses earlier transitions.

## Future improvements

Record an ordered transition log if exact reconstruction becomes necessary.

## Interview discussion

Why can a receipt timestamp predate a resolved incident’s start?
