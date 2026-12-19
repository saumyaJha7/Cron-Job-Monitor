# Cron Job Monitor guide

1. Follow a signal through [the architecture](ARCHITECTURE.md).
2. Work through [incident history](features/incident-history.md) and its race timelines. Then follow [automatic UI refresh](features/automatic-ui-refresh.md) from a change to its display.
   Follow [email notifications](features/notifications.md) from a persisted transition to SMTP acceptance.
   The [implementation report](notification-report.md) includes the modularity review and verification results.
3. Use [the decision index](DESIGN_DECISIONS.md) to compare alternatives. Start with ADR-003 through ADR-006 for an interview.
4. Reproduce the checks in [testing](TESTING.md).
5. Explore the [interface design and accessibility audit](design/README.md).
6. Review [limits and future work](KNOWN_LIMITATIONS.md) before changing deployment topology.
7. Review the [MVP stabilization audit](audit/README.md) and [interview preparation guide](INTERVIEW_PREPARATION.md).

[The CodeZero assessment record](CODE0_USAGE.md) documents three completed
activities: concurrency and mutex analysis, MongoDB index and query
optimization, and BullMQ notification reliability. It is separate from the
implementation guide. Codex also assisted with the incident feature.
