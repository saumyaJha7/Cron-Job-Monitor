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
    const currentTime = new Date();

    const monitor = await Monitor.findOneAndUpdate(
      { secretToken },
      {
        $max: {
          lastPingedAt: currentTime,
        },
        $set: {
          status: "healthy",
        },
      },
      {
        returnDocument: "after",
        runValidators: true,
      },
    ).select("_id");

    if (!monitor) {
      res.status(404).json({
        success: false,
        message: "Monitor not found",
      });
      return;
    }

    try {
      await Heartbeat.create({ monitorId: monitor._id, receivedAt: currentTime });
    } catch {
      console.error("Failed to save heartbeat history.");
    }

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
