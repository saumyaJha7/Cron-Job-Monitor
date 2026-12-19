import { z } from "zod";
import { eventSchema, occurredAt, eventId, PermanentFailure, type NotificationEvent } from "./events.ts";

const envelope = z.strictObject({
  version: z.literal(1),
  eventId: z.string(),
  occurredAt: z.iso.datetime({ precision: 3 }),
  transition: eventSchema,
  channel: z.string().regex(/^[a-z]+$/),
  channelData: z.unknown(),
}).refine(job => job.eventId === eventId(job.transition, job.channel) &&
  job.occurredAt === occurredAt(job.transition) &&
  job.occurredAt >= job.transition.data.incidentStartedAt);

export type NotificationJob = z.infer<typeof envelope>;
export type ChannelHandler = (event: NotificationEvent, delivery: unknown) => Promise<void>;

export function parseJob(input: unknown) {
  const result = envelope.safeParse(input);
  if (!result.success) throw new PermanentFailure("Invalid notification");
  return result.data;
}

export function createDispatcher(handlers: ReadonlyMap<string, ChannelHandler>) {
  return async (job: NotificationJob) => {
    const handler = handlers.get(job.channel);
    if (!handler) throw new PermanentFailure("Unsupported channel");
    await handler(job.transition, job.channelData);
  };
}
