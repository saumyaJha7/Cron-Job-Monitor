# ADR-002 · History lookup and one open incident

## Status

Accepted for the MVP

## Context

Concurrent inserts and retries can both observe a missing incident.

## Requirements and constraints

Allow any number of resolved rows and one open row per monitor.

## Alternatives considered

- Checking first is simple but leaves a gap before insertion.
- A unique pair of monitor and resolution time limits open rows but also rejects two equal recovery times.

## Selected approach

Index {monitorId: 1, startedAt: -1} for ordered reads and prefix deletes. Enforce uniqueness on monitorId only where resolvedAt is null.

## Reasoning

The database arbitrates competing inserts. Resolved history has no uniqueness requirement.

## Implementation

Codex chose to await Incident.init() before listen and scan using the existing Mongoose auto-index setting. Starting immediately risks an unprotected window. On E11000 verify the key pattern and the exact matching open transition before accepting a competing insert.

See backend/src/models/incident.model.ts, backend/src/index.ts and backend/src/services/incident.service.ts.

## Trade-offs

More storage and insert work buy bounded ordered reads and a hard upper bound on open count.

## Failure scenarios and limitations

Conflicting data or missing index permissions can block startup. Uniqueness cannot enforce the presence of a row. Keep automatic indexing enabled in this configuration.

## Future improvements

Deploy indexes through a migration with explicit index readiness checks if automatic builds are disabled.

## Interview discussion

Why could an ordinary unique monitorId index prevent the second outage?
