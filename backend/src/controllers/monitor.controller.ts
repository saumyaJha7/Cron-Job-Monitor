import { Incident } from "../models/incident.model.ts";
import { withMonitorLock } from "../utils/monitor-lock.ts";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { Heartbeat } from "../models/heartbeat.model.ts";
import { Monitor, type MonitorAttributes } from "../models/monitor.model.ts";
import { generateSecretToken } from "../utils/token.ts";
import {
  createMonitorSchema,
  isValidMonitorId,
  updateMonitorSchema,
} from "../validators/monitor.validator.ts";

const MAX_TOKEN_COLLISION_RETRIES = 3;

interface SerializedMonitorBase {
  _id: unknown;
  name: string;
  desc?: string | null;
  interval: number;
  gracePeriod: number;
  notificationsEnabled: boolean;
  status: MonitorAttributes["status"];
  lastPingedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

type MonitorRecord = SerializedMonitorBase & {
  secretToken?: string;
  statusChangedAt?: Date | null;
};

function getPublicBaseUrl(): string {
  const baseUrl =
    process.env.PUBLIC_BASE_URL?.trim() ||
    process.env.BETTER_AUTH_URL?.trim();

  if (!baseUrl) {
    throw new Error(
      "PUBLIC_BASE_URL or BETTER_AUTH_URL must be configured to build heartbeat URLs.",
    );
  }

  return baseUrl.replace(/\/+$/, "");
}

function buildHeartbeatUrl(secretToken: string): string {
  return `${getPublicBaseUrl()}/api/heartbeat/${secretToken}`;
}

function serializeMonitorSummary(monitor: MonitorRecord): SerializedMonitorBase {
  return {
    _id: monitor._id,
    name: monitor.name,
    ...(monitor.desc !== undefined && monitor.desc !== null
      ? { desc: monitor.desc }
      : {}),
    interval: monitor.interval,
    gracePeriod: monitor.gracePeriod,
    notificationsEnabled: monitor.notificationsEnabled ?? true,
    status: monitor.status,
    lastPingedAt: monitor.lastPingedAt ?? null,
    createdAt: monitor.createdAt,
    updatedAt: monitor.updatedAt,
  };
}

function serializeMonitorDetail(monitor: MonitorRecord & { secretToken: string }) {
  return {
    ...serializeMonitorSummary(monitor),
    statusChangedAt: monitor.statusChangedAt ?? null,
    heartbeatUrl: buildHeartbeatUrl(monitor.secretToken),
  };
}

function getAuthenticatedUserId(req: Request): string | null {
  return req.user?.id ?? null;
}

function getMonitorIdParam(req: Request): string {
  return typeof req.params.id === "string" ? req.params.id : "";
}

function isDuplicateSecretTokenError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const mongoErr = error as {
    code?: unknown;
    keyPattern?: Record<string, unknown>;
  };
  return (
    mongoErr.code === 11000 &&
    Boolean(mongoErr.keyPattern && "secretToken" in mongoErr.keyPattern)
  );
}

function sendValidationError(res: Response, error: z.ZodError): void {
  const flattened = z.flattenError(error);
  res.status(400).json({
    success: false,
    message: "Validation failed.",
    errors: {
      formErrors: flattened.formErrors,
      fieldErrors: flattened.fieldErrors,
    },
  });
}

function sendInvalidIdError(res: Response): void {
  res.status(400).json({
    success: false,
    message: "Invalid monitor ID.",
  });
}

function sendNotFoundError(res: Response): void {
  res.status(404).json({
    success: false,
    message: "Monitor not found.",
  });
}

export async function createMonitor(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const parsed = createMonitorSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    // Validate base URL config before creating a monitor record.
    getPublicBaseUrl();

    for (let attempt = 1; attempt <= MAX_TOKEN_COLLISION_RETRIES; attempt++) {
      const secretToken = generateSecretToken();
      try {
        const monitor = await Monitor.create({
          ...parsed.data,
          userId,
          secretToken,
        });

        res.setHeader("Cache-Control", "no-store");
        res.status(201).json({
          success: true,
          message: "Monitor created successfully",
          data: serializeMonitorDetail(monitor),
        });
        return;
      } catch (error) {
        if (
          isDuplicateSecretTokenError(error) &&
          attempt < MAX_TOKEN_COLLISION_RETRIES
        ) {
          continue;
        }
        if (isDuplicateSecretTokenError(error)) {
          res.status(500).json({
            success: false,
            message: "Unable to generate a unique heartbeat token. Please retry.",
          });
          return;
        }
        throw error;
      }
    }
  } catch (error) {
    next(error);
  }
}

export async function getMonitors(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const monitors = await Monitor.find({ userId })
      .select("-secretToken -__v -userId")
      .sort({ createdAt: -1 });

    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({
      success: true,
      data: monitors.map(serializeMonitorSummary),
    });
  } catch (error) {
    next(error);
  }
}

export async function getMonitorById(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const monitorId = getMonitorIdParam(req);
    if (!isValidMonitorId(monitorId)) {
      sendInvalidIdError(res);
      return;
    }

    const monitor = await Monitor.findOne({
      _id: monitorId,
      userId,
    });

    if (!monitor) {
      sendNotFoundError(res);
      return;
    }

    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({
      success: true,
      data: serializeMonitorDetail(monitor),
    });
  } catch (error) {
    next(error);
  }
}

export const getHeartbeatHistory = historyHandler("heartbeats");
export const getIncidentHistory = historyHandler("incidents");

function historyHandler(kind: "heartbeats" | "incidents") {
  return async function getHistory(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const userId = getAuthenticatedUserId(req);
      if (!userId) {
        res.status(401).json({ success: false, message: "Authentication required." });
        return;
      }

      const monitorId = getMonitorIdParam(req);
      if (!isValidMonitorId(monitorId)) {
        sendInvalidIdError(res);
        return;
      }

      if (!(await Monitor.exists({ _id: monitorId, userId }))) {
        sendNotFoundError(res);
        return;
      }

      const data = kind === "incidents"
        ? await Incident.find({ monitorId }).sort({ startedAt: -1 }).limit(50)
            .select("_id startedAt resolvedAt").lean()
        : await Heartbeat.find({ monitorId }).sort({ receivedAt: -1 }).limit(50)
            .select("_id receivedAt").lean();

      res.setHeader("Cache-Control", "no-store");
      res.status(200).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  };
}

export async function updateMonitor(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const monitorId = getMonitorIdParam(req);
    if (!isValidMonitorId(monitorId)) {
      sendInvalidIdError(res);
      return;
    }

    const parsed = updateMonitorSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error);
      return;
    }

    const monitor = await withMonitorLock(monitorId, async () =>
      Monitor.findOneAndUpdate(
        { _id: monitorId, userId },
        { $set: parsed.data },
        { returnDocument: "after", runValidators: true },
      ).select("-secretToken -__v -userId"),
    );

    if (!monitor) {
      sendNotFoundError(res);
      return;
    }

    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({
      success: true,
      message: "Monitor updated successfully",
      data: serializeMonitorSummary(monitor),
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteMonitor(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const userId = getAuthenticatedUserId(req);
    if (!userId) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    const monitorId = getMonitorIdParam(req);
    if (!isValidMonitorId(monitorId)) {
      sendInvalidIdError(res);
      return;
    }

    const deleted = await withMonitorLock(monitorId, async () => {
      const monitor = await Monitor.findOneAndDelete({ _id: monitorId, userId });
      if (!monitor) return false;

      try {
        await Heartbeat.deleteMany({ monitorId: monitor._id });
      } catch {
        console.error("Failed to delete heartbeat history.");
      }
      try {
        await Incident.deleteMany({ monitorId: monitor._id });
      } catch {
        console.error("Failed to delete incident history.");
      }
      return true;
    });

    if (!deleted) {
      sendNotFoundError(res);
      return;
    }

    res.status(200).json({
      success: true,
      message: "Monitor deleted successfully",
    });
  } catch (error) {
    next(error);
  }
}
