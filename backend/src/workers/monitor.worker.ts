import { capture, publishTransition } from "../notifications/producer.ts";
import type { Transition } from "../notifications/events.ts";
import { Incident } from "../models/incident.model.ts";
import { withMonitorLock } from "../utils/monitor-lock.ts";
import { recordDowntime, tryReconcileIncident } from "../services/incident.service.ts";
import { Monitor } from "../models/monitor.model.ts";
import { redactSensitive } from "../utils/redact.ts";

const DEFAULT_MONITOR_CHECK_INTERVAL_MS = 10_000;
const MAX_TIMER_DELAY_MS = 2_147_483_647;

let isRunning = false;
let scheduledTimer: ReturnType<typeof setTimeout> | null = null;
let activeScanPromise: Promise<void> | null = null;
let stopPromise: Promise<void> | null = null;

/**
 * Reads and validates MONITOR_CHECK_INTERVAL_MS within Node.js's supported 32-bit timer range.
 */
export function getMonitorCheckIntervalMs(): number {
  const raw = process.env.MONITOR_CHECK_INTERVAL_MS;
  if (raw === undefined) {
    return DEFAULT_MONITOR_CHECK_INTERVAL_MS;
  }

  const trimmed = raw.trim();
  if (trimmed === "" || !/^\d+$/.test(trimmed)) {
    throw new Error(
      "Invalid MONITOR_CHECK_INTERVAL_MS: must be a positive integer in milliseconds.",
    );
  }

  const parsed = Number(trimmed);
  if (
    !Number.isSafeInteger(parsed) ||
    parsed < 1 ||
    parsed > MAX_TIMER_DELAY_MS
  ) {
    throw new Error(
      `Invalid MONITOR_CHECK_INTERVAL_MS: must be between 1 and ${MAX_TIMER_DELAY_MS} milliseconds.`,
    );
  }

  return parsed;
}

/**
 * Pure deadline evaluator matching the MongoDB strict greater-than rule:
 * currentTime > lastPingedAt + (interval + gracePeriod) * 1000
 */
export function isMonitorOverdue(
  monitor: {
    status: string;
    lastPingedAt: Date | null;
    interval: number;
    gracePeriod: number;
  },
  currentTime: Date,
): boolean {
  if (monitor.status !== "healthy" || !monitor.lastPingedAt) {
    return false;
  }
  const deadlineMs =
    monitor.lastPingedAt.getTime() +
    (monitor.interval + monitor.gracePeriod) * 1000;
  return currentTime.getTime() > deadlineMs;
}

export function buildOverdueFilter(now: Date) {
  return {
    status: "healthy" as const,
    lastPingedAt: { $ne: null },
    $expr: {
      $gt: [
        now,
        { $add: [
          "$lastPingedAt",
          { $multiply: [{ $add: ["$interval", "$gracePeriod"] }, 1000] },
        ] },
      ],
    },
  };
}

async function detectDowntime(id: string) {
  const monitor = await Monitor.findOne({ _id: id, ...buildOverdueFilter(new Date()) })
    .select("status statusChangedAt userId notificationsEnabled name interval gracePeriod").lean();
  if (!monitor) return;

  await tryReconcileIncident(monitor);
  const detectedAt = new Date();
  const result = await Monitor.updateOne(
    { _id: id, ...buildOverdueFilter(detectedAt) },
    { $set: { status: "down", statusChangedAt: detectedAt } },
  );
  if (result.modifiedCount) {
    const incident = await recordDowntime(monitor._id, detectedAt);
    if (incident) return capture(monitor, incident);
  }
}

async function repairHistory(id: string) {
  const monitor = await Monitor.findById(id).select("status statusChangedAt").lean();
  if (monitor) await tryReconcileIncident(monitor);
}

async function processCandidates(ids: Iterable<string>, operation: (id: string) => Promise<void | Transition>) {
  for (const id of ids) {
    try {
      const notification = await withMonitorLock(id, () => operation(id));
      if (notification) await publishTransition(notification);
    } catch {
      console.error("[MonitorWorker] Monitor processing failed.");
    }
  }
}

export async function checkMonitors(currentTime: Date = new Date()) {
  const candidates = await Monitor.find(buildOverdueFilter(currentTime)).select("_id").lean();
  await processCandidates(candidates.map(({ _id }) => String(_id)), detectDowntime);

  const [down, open] = await Promise.all([
    Monitor.find({ status: "down" }).select("_id").lean(),
    Incident.find({ resolvedAt: null }).select("monitorId -_id").lean(),
  ]);
  const ids = new Set(down.map(({ _id }) => String(_id)));
  for (const { monitorId } of open) ids.add(String(monitorId));
  await processCandidates(ids, repairHistory);
}

async function runScanCycle(delayMs: number): Promise<void> {
  if (!isRunning) {
    return;
  }

  const scan = (async () => {
    try {
      await checkMonitors();
    } catch (error) {
      const safeMessage =
        error instanceof Error
          ? `${error.name}: ${redactSensitive(error.message)}`
          : "Unknown error";
      console.error("[MonitorWorker] Monitoring scan failed:", safeMessage);
    } finally {
      activeScanPromise = null;
      if (isRunning) {
        scheduledTimer = setTimeout(() => {
          scheduledTimer = null;
          void runScanCycle(delayMs);
        }, delayMs);
      }
    }
  })();

  activeScanPromise = scan;
  await scan;
}

/**
 * Starts the background monitoring worker using recursive setTimeout scheduling.
 */
export function startMonitorWorker(): void {
  if (isRunning) {
    return;
  }

  const delayMs = getMonitorCheckIntervalMs();
  isRunning = true;
  console.log(`[MonitorWorker] Started with a ${delayMs}ms delay`);
  void runScanCycle(delayMs);
}

/**
 * Stops scheduling new scans and waits for any in-flight scan to settle.
 */
export async function stopMonitorWorker(): Promise<void> {
  if (stopPromise) {
    return stopPromise;
  }

  if (!isRunning && scheduledTimer === null && activeScanPromise === null) {
    return;
  }

  const wasActive = isRunning || scheduledTimer !== null || activeScanPromise !== null;
  isRunning = false;

  if (scheduledTimer !== null) {
    clearTimeout(scheduledTimer);
    scheduledTimer = null;
  }

  stopPromise = (async () => {
    try {
      if (activeScanPromise) {
        await activeScanPromise;
      }
      if (wasActive) {
        console.log("[MonitorWorker] Stopped");
      }
    } finally {
      stopPromise = null;
    }
  })();

  return stopPromise;
}
