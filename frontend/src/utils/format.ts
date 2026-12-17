export type IntervalUnit = "seconds" | "minutes" | "hours" | "days";

export const UNIT_MULTIPLIERS: Record<IntervalUnit, number> = {
  seconds: 1,
  minutes: 60,
  hours: 3600,
  days: 86400,
};

export const INTERVAL_UNIT_OPTIONS: Array<{
  value: IntervalUnit;
  label: string;
}> = [
  { value: "seconds", label: "Seconds" },
  { value: "minutes", label: "Minutes" },
  { value: "hours", label: "Hours" },
  { value: "days", label: "Days" },
];

/**
 * Converts a duration in seconds into the largest exact whole-number unit
 * without rounding or altering the original value.
 */
export function secondsToIntervalParts(totalSeconds: number): {
  value: number;
  unit: IntervalUnit;
} {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return { value: 5, unit: "minutes" };
  }

  if (totalSeconds % UNIT_MULTIPLIERS.days === 0) {
    return { value: totalSeconds / UNIT_MULTIPLIERS.days, unit: "days" };
  }
  if (totalSeconds % UNIT_MULTIPLIERS.hours === 0) {
    return { value: totalSeconds / UNIT_MULTIPLIERS.hours, unit: "hours" };
  }
  if (totalSeconds % UNIT_MULTIPLIERS.minutes === 0) {
    return { value: totalSeconds / UNIT_MULTIPLIERS.minutes, unit: "minutes" };
  }
  return { value: totalSeconds, unit: "seconds" };
}

function pluralize(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? "" : "s"}`;
}

/**
 * Formats an integer number of seconds into a human-readable duration.
 */
export function formatDuration(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
    return "Invalid duration";
  }

  const rounded = Math.floor(totalSeconds);
  if (rounded === 0) {
    return "0 seconds";
  }

  const units: Array<{ label: string; size: number }> = [
    { label: "day", size: UNIT_MULTIPLIERS.days },
    { label: "hour", size: UNIT_MULTIPLIERS.hours },
    { label: "minute", size: UNIT_MULTIPLIERS.minutes },
    { label: "second", size: 1 },
  ];

  const parts: string[] = [];
  let remaining = rounded;

  for (const { label, size } of units) {
    if (remaining >= size) {
      const count = Math.floor(remaining / size);
      remaining %= size;
      parts.push(pluralize(count, label));
    }
    if (parts.length === 2) {
      break;
    }
  }

  return parts.join(" ");
}

/**
 * Formats a heartbeat timestamp into a relative label, returning "Never" for null.
 */
export function formatRelativeTime(dateInput: string | null): string {
  if (!dateInput) {
    return "Never";
  }

  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) {
    return "Unknown";
  }

  const diffSeconds = Math.floor((Date.now() - parsed.getTime()) / 1000);
  if (diffSeconds < 5) {
    return "Just now";
  }
  if (diffSeconds < 60) {
    return `${pluralize(diffSeconds, "second")} ago`;
  }

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${pluralize(diffMinutes, "minute")} ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${pluralize(diffHours, "hour")} ago`;
  }

  const diffDays = Math.floor(diffHours / 24);
  return `${pluralize(diffDays, "day")} ago`;
}

/**
 * Formats a timestamp into a localized date/time string, returning "Never" for null.
 */
export function formatExactTimestamp(dateInput: string | null): string {
  if (!dateInput) {
    return "Never";
  }

  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) {
    return "Unknown";
  }

  return parsed.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
