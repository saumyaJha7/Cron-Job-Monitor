import { mongo, type Types } from "mongoose";
import { Incident } from "../models/incident.model.ts";
import type { MonitorAttributes } from "../models/monitor.model.ts";

type State = Pick<MonitorAttributes, "status" | "statusChangedAt"> & {
  _id: Types.ObjectId;
};

// All calls require the monitor lock. Never acquire it recursively here.
export async function recordDowntime(monitorId: Types.ObjectId, startedAt: Date) {
  try {
    return await Incident.create({ monitorId, startedAt });
  } catch (error) {
    // Only accept a competing insertion for this exact transition.
    if (
      error instanceof mongo.MongoServerError &&
      error.code === 11000 &&
      error.keyPattern?.monitorId === 1 &&
      Object.keys(error.keyPattern).length === 1 &&
      await Incident.exists({ monitorId, startedAt, resolvedAt: null })
    ) return;
    throw error;
  }
}

export async function resolveIncident(monitorId: Types.ObjectId, at: Date) {
  // Clamp even when a queued receipt predates the open incident.
  return Incident.findOneAndUpdate(
    { monitorId, resolvedAt: null },
    [{ $set: { resolvedAt: { $max: ["$startedAt", at] } } }],
    { updatePipeline: true, returnDocument: "after" },
  );
}

export async function reconcileIncident(monitor: State) {
  const { _id, status, statusChangedAt } = monitor;
  const open = await Incident.findOne({ monitorId: _id, resolvedAt: null })
    .select("startedAt").lean();

  if (status !== "down") {
    if (!open) return;
    const recovery = status === "healthy" && statusChangedAt &&
      statusChangedAt >= open.startedAt ? statusChangedAt : new Date();
    await resolveIncident(_id, recovery);
    return;
  }

  if (open) {
    if (!statusChangedAt || open.startedAt.getTime() === statusChangedAt.getTime()) return;
    // A previous recovery was lost. The next detection bounds the old period.
    await resolveIncident(_id, statusChangedAt);
  }
  await recordDowntime(_id, statusChangedAt ?? new Date());
}

// Secondary writes must never block a primary state transition on failure.
export async function tryReconcileIncident(monitor: State) {
  try {
    await reconcileIncident(monitor);
  } catch {
    console.error("Incident reconciliation failed.");
  }
}
