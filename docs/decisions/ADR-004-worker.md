# ADR-004 · Conditional transitions replace bulk writes

## Status

Accepted for the MVP

## Context

updateMany cheaply counted changed monitors when only state mattered. The worker now needs the identity and time of each transition.

## Requirements and constraints

Keep the strict deadline test in MongoDB and preserve nonoverlapping recursive scheduling.

## Alternatives considered

- Fetching every healthy document makes per-monitor logic easy but transfers unnecessary rows and ages the decision.
- Bulk updates minimize network trips but a later read cannot tell which monitor changed in that operation.

## Selected approach

Query overdue IDs with $expr. Under each lock re-read the condition, repair old history, then repeat the predicate in updateOne with a fresh time. Only modifiedCount permits opening the incident.

## Reasoning

A queued heartbeat, delete or change to grace can invalidate the first result. Rechecking before repair avoids needless work and the final predicate guards the actual write.

## Implementation

Codex chose sequential processing over parallel batches to bound database pressure. processCandidates catches each failure. The immediate scan schedules the next delay only after both phases finish.

See backend/src/workers/monitor.worker.ts.

## Trade-offs

Extra round trips increase latency for later monitors. The default 10 seconds is a delay after completion.

## Failure scenarios and limitations

A failed candidate query aborts that scan. The existing scheduler retries. A healthy monitor that recovers before detection can escape observation.

## Future improvements

Index a maintained deadline and consider bounded parallelism after profiling.

## Interview discussion

Which predicate protects against a configuration change after candidate selection?
