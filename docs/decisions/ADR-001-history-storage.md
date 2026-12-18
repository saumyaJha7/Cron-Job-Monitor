# ADR-001 · Separate receipts and downtime periods

## Status

Accepted for the MVP

## Context

A signal is immutable. An outage has two endpoints and can change once. Frequent receipts would dominate a shared timeline.

## Requirements and constraints

Keep owner checks current and retain incidents beyond the heartbeat retention window.

## Alternatives considered

- One typed collection makes timelines easy but mixes schemas and complicates expiration.
- An append-only stream preserves events but requires pairing transitions to read durations.

## Selected approach

Use separate Heartbeat and Incident collections referencing Monitor. Derive ongoing status from null resolvedAt and duration from the two endpoints or the current clock.

## Reasoning

Separate access patterns justify independent indexes. Duplicating userId risks stale permissions. Storing a running duration or status requires redundant writes. Domain dates avoid confusing repair time with persistence time.

## Implementation

Only receipts have a single-field 30-day TTL. Both schemas omit automatic timestamps. Read ownership from the parent.

See backend/src/models/{heartbeat,incident}.model.ts and backend/src/controllers/monitor.controller.ts.

## Trade-offs

Parent lookup costs a query. Combined timelines need a merge.

## Failure scenarios and limitations

TTL runs asynchronously. Incident data can grow for the lifetime of a monitor.

## Future improvements

Measure growth and consider archived summaries or an explicit retention policy.

## Interview discussion

Why would a TTL on startedAt be unsafe for an ongoing incident?
