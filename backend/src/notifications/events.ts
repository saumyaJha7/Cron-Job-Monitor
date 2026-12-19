import { z } from "zod";

const id = z.string().regex(/^[a-f0-9]{24}$/);
const time = z.iso.datetime({ precision: 3 });
const data = z.strictObject({
  monitorId: id,
  incidentId: id,
  monitorName: z.string().trim().min(1),
  interval: z.int().positive(),
  gracePeriod: z.int().nonnegative(),
  incidentStartedAt: time,
});

export const eventSchema = z.discriminatedUnion("event", [
  z.strictObject({ event: z.literal("incident"), data }),
  z.strictObject({ event: z.literal("recovery"), data: data.extend({ incidentResolvedAt: time }) }),
]);

export type NotificationEvent = z.infer<typeof eventSchema>;
export type Transition = NotificationEvent & { ownerId: string; enabled: boolean };

export function eventId(event: NotificationEvent, channel: string) {
  return [event.data.incidentId, event.event, channel].join("-");
}

export function occurredAt(event: NotificationEvent) {
  return event.event === "incident" ? event.data.incidentStartedAt : event.data.incidentResolvedAt;
}

export function identifiers(event: NotificationEvent, channel: string) {
  return {
    monitorId: event.data.monitorId, incidentId: event.data.incidentId,
    event: event.event, channel, jobId: eventId(event, channel),
  };
}

export class PermanentFailure extends Error {}
