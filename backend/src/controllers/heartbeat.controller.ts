import { capture, publishTransition } from "../notifications/producer.ts";
import { withMonitorLock } from "../utils/monitor-lock.ts";
import { resolveIncident, tryReconcileIncident } from "../services/incident.service.ts";
import type { Request, Response } from "express";
import { Heartbeat } from "../models/heartbeat.model.ts";
import { Monitor } from "../models/monitor.model.ts";

const SECRET_TOKEN_REGEX = /^[a-f0-9]{64}$/;

export async function recordHeartbeat(
  req: Request,
  res: Response,
): Promise<void> {
  const secretToken =
    typeof req.params.secretToken === "string" ? req.params.secretToken : "";

  if (!SECRET_TOKEN_REGEX.test(secretToken)) {
    res.status(400).json({
      success: false,
      message: "Invalid heartbeat token format",
    });
    return;
  }

  try {
    const receivedAt = new Date();
    const target = await Monitor.exists({ secretToken });
    const accepted = target && await withMonitorLock(String(target._id), async () => {
      const filter = { _id: target._id, secretToken };
      const monitor = await Monitor.findOne(filter)
        .select("status statusChangedAt userId notificationsEnabled name interval gracePeriod").lean();
      if (!monitor) return false;

      await tryReconcileIncident(monitor);
      const changedAt = new Date(Math.max(
        receivedAt.getTime(),
        monitor.statusChangedAt?.getTime() ?? 0,
      ));
      const result = await Monitor.updateOne(
        { ...filter, status: monitor.status },
        {
          $max: { lastPingedAt: receivedAt },
          $set: {
            status: "healthy",
            ...(monitor.status !== "healthy" && { statusChangedAt: changedAt }),
          },
        },
        { runValidators: true },
      );
      if (!result.matchedCount) return false;

      let notification;
      if (monitor.status === "down") {
        try {
          const incident = await resolveIncident(target._id, changedAt);
          if (incident?.resolvedAt && incident.startedAt.getTime() === monitor.statusChangedAt?.getTime()) {
            notification = capture(monitor, incident);
          }
        } catch {
          console.error("Incident resolution failed.");
        }
      }
      try {
        await Heartbeat.create({ monitorId: target._id, receivedAt });
      } catch {
        console.error("Failed to save heartbeat history.");
      }
      return { notification };
    });

    if (!accepted) {
      res.status(404).json({ success: false, message: "Monitor not found" });
      return;
    }

    if (accepted.notification) await publishTransition(accepted.notification);
    res.status(200).json({
      success: true,
      message: "Heartbeat recorded successfully",
    });
  } catch {
    console.error("Heartbeat ingestion failed.");

    res.status(500).json({
      success: false,
      message: "Failed to record heartbeat",
    });
  }
}
