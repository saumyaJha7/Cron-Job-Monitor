import { ObjectId, type Db } from "mongodb";
import type { Types } from "mongoose";
import type { MonitorAttributes } from "../models/monitor.model.ts";
import type { IncidentAttributes } from "../models/incident.model.ts";
import { parseJob, type NotificationJob } from "./dispatcher.ts";
import { emailDelivery } from "./email/handler.ts";
import { identifiers, occurredAt, type Transition } from "./events.ts";

type MonitorSnapshot = Pick<MonitorAttributes, "name" | "interval" | "gracePeriod" | "userId" | "notificationsEnabled">;
type IncidentRecord = IncidentAttributes & { _id: Types.ObjectId };

// Copy only scalar values while the monitor is locked.
export function capture(monitor: MonitorSnapshot, incident: IncidentRecord): Transition {
  const context = { ownerId: monitor.userId, enabled: monitor.notificationsEnabled ?? true };
  const data = {
    monitorId: String(incident.monitorId), incidentId: String(incident._id),
    monitorName: monitor.name, interval: monitor.interval, gracePeriod: monitor.gracePeriod,
    incidentStartedAt: incident.startedAt.toISOString(),
  };
  return incident.resolvedAt
    ? { ...context, event: "recovery", data: { ...data, incidentResolvedAt: incident.resolvedAt.toISOString() } }
    : { ...context, event: "incident", data };
}

export function verifiedOwner(db: Db) {
  return async (id: string) => {
    if (!ObjectId.isValid(id)) return null;
    return db.collection<{ emailVerified: boolean; email: string }>("user").findOne(
      { _id: new ObjectId(id) },
      { projection: { email: 1, emailVerified: 1, _id: 0 }, timeoutMS: 1500 },
    );
  };
}

type OwnerLookup = (id: string) => Promise<{ emailVerified: boolean; email: string } | null>;
export function createProducer(lookup: OwnerLookup, enqueue: (job: NotificationJob) => Promise<void>) {
  return async ({ ownerId, enabled, ...transition }: Transition) => {
    const ids = identifiers(transition, "email");
    if (!enabled) return;
    try {
      const owner = await lookup(ownerId);
      const recipient = emailDelivery.safeParse({ to: owner?.email });
      if (owner?.emailVerified !== true || !recipient.success) {
        console.warn(owner ? "Notification skipped: unverified or invalid address" : "Notification skipped: missing owner", ids);
        return;
      }
      const job = parseJob({
        version: 1, eventId: ids.jobId, occurredAt: occurredAt(transition),
        transition, channel: ids.channel, channelData: recipient.data,
      });
      console.info("Notification generated", ids);
      await enqueue(job);
      console.info("Notification enqueue acknowledged", ids);
    } catch {
      console.error("Notification publication failed", ids);
    }
  };
}

let publish: ReturnType<typeof createProducer> | undefined;
export function setPublisher(next?: typeof publish) {
  publish = next;
}

export async function publishTransition(snapshot: Transition) {
  try {
    await publish?.(snapshot);
  } catch {
    console.error("Notification publisher unavailable");
  }
}
