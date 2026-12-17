import { Monitor } from "../models/monitor.model.ts";

const DEFAULT_MONITOR_CHECK_INTERVAL_MS = 10_000;
const MAX_TIMER_DELAY_MS = 2_147_483_647;

let isRunning = false;
let scheduledTimer: ReturnType<typeof setTimeout> | null = null;
let activeScanPromise: Promise<void> | null = null;
let stopPromise: Promise<void> | null = null;

function redactSensitive(message: string): string {
  return message
    .replace(/\b[a-f0-9]{64}\b/gi, "[REDACTED]")
    .replace(/mongodb(\+srv)?:\/\/[^\s]+/gi, "[REDACTED_URI]");
}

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
 * Evaluates overdue healthy monitors directly in MongoDB and transitions them to "down".
 */
export async function checkMonitors(currentTime: Date = new Date()) {
  const result = await Monitor.updateMany(
    {
      status: "healthy",
      lastPingedAt: {
        $ne: null,
      },
      $expr: {
        $gt: [
          currentTime,
          {
            $add: [
              "$lastPingedAt",
              {
                $multiply: [
                  {
                    $add: ["$interval", "$gracePeriod"],
                  },
                  1000,
                ],
              },
            ],
          },
        ],
      },
    },
    {
      $set: {
        status: "down",
      },
    },
  );

  if (result.modifiedCount > 0) {
    console.log(
      `[MonitorWorker] Marked ${result.modifiedCount} ${
        result.modifiedCount === 1 ? "monitor" : "monitors"
      } as down`,
    );
  }

  return result;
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
