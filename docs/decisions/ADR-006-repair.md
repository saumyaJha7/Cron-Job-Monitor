# ADR-006 · Monitor authority and eventual repair

## Status

Accepted for the MVP

## Context

Monitor and history writes can fail independently. A single-document update cannot commit both.

## Requirements and constraints

Continue health updates and successful POST responses during secondary failures.

## Alternatives considered

- Transactions give atomic visibility but can reject a valid signal during history failures and add coordination.
- Ignoring inconsistencies keeps the write path short but can leave permanent open incidents after recovery.

## Selected approach

Treat Monitor as authoritative. Repair before transitions and during phase two of the same worker. Log sanitized failures and retry naturally.

## Reasoning

Recovering current state is more valuable here than blocking ingestion for exact history.

## Implementation

Codex chose the deduplicated union of down IDs and open incident references over joining full histories. Re-read under lock. For missing starts use statusChangedAt or observation time. For healthy use an applicable recovery time or observation time. Close unexpected pending rows at observation rather than discard evidence. For mismatched down starts close the old row at the new detection, clamped to its start, and open the current period. Without a transition timestamp preserve an existing open row.

See backend/src/services/incident.service.ts and backend/src/workers/monitor.worker.ts.

## Trade-offs

Consistent rows need no writes. Scans still revisit every down monitor. The partial index limits eligible incident entries. Recovery estimates can overstate duration.

## Failure scenarios and limitations

An insert failure leaves down without history. Resolution failure leaves healthy with an open row. If failures span an entire outage the last transition alone cannot recreate it. A stale row’s true recovery time can be lost.

## Future improvements

Persist transition events atomically if complete auditing becomes required.

## Interview discussion

Why does a uniqueness constraint alone fail to restore missing incidents?
