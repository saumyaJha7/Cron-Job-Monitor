import { z } from "zod";
import { UNIT_MULTIPLIERS, type IntervalUnit } from "../utils/format";

const INTERVAL_UNITS = ["seconds", "minutes", "hours", "days"] as const;

export const MAX_NAME_LENGTH = 120;
export const MAX_DESC_LENGTH = 500;
export const MAX_INTERVAL_SECONDS = 365 * 24 * 60 * 60; // 1 year
export const MAX_GRACE_PERIOD_SECONDS = 30 * 24 * 60 * 60; // 30 days

export const monitorFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Monitor name is required.")
      .max(MAX_NAME_LENGTH, `Monitor name must be at most ${MAX_NAME_LENGTH} characters.`),
    desc: z
      .string()
      .trim()
      .max(MAX_DESC_LENGTH, `Description must be at most ${MAX_DESC_LENGTH} characters.`)
      .optional(),
    intervalValue: z
      .number({ error: "Enter a valid interval number." })
      .refine((val) => Number.isFinite(val), "Enter a finite number.")
      .positive("Interval must be greater than 0."),
    intervalUnit: z.enum(INTERVAL_UNITS),
    notificationsEnabled: z.boolean(),
    gracePeriod: z
      .number({ error: "Enter a valid grace period in seconds." })
      .refine((val) => Number.isFinite(val), "Enter a finite number.")
      .int("Grace period must be a whole number.")
      .min(0, "Grace period cannot be negative.")
      .max(
        MAX_GRACE_PERIOD_SECONDS,
        "Grace period cannot exceed 30 days (2,592,000 seconds).",
      )
      .refine(
        (val) => Number.isSafeInteger(val),
        "Grace period is out of safe integer range.",
      ),
  })
  .superRefine((data, ctx) => {
    const seconds = convertIntervalToSeconds(
      data.intervalValue,
      data.intervalUnit,
    );
    if (!Number.isSafeInteger(seconds) || seconds < 1) {
      ctx.addIssue({
        code: "custom",
        path: ["intervalValue"],
        message:
          "Interval must convert to a whole positive number of seconds.",
      });
      return;
    }
    if (seconds > MAX_INTERVAL_SECONDS) {
      ctx.addIssue({
        code: "custom",
        path: ["intervalValue"],
        message: "Interval cannot exceed 1 year (31,536,000 seconds).",
      });
    }
  });

export type MonitorFormValues = z.infer<typeof monitorFormSchema>;

export function convertIntervalToSeconds(
  value: number,
  unit: IntervalUnit,
): number {
  return value * UNIT_MULTIPLIERS[unit];
}
