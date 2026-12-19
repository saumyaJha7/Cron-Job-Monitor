import { z } from "zod";
import { UNIT_MULTIPLIERS, type IntervalUnit } from "../utils/format";

const INTERVAL_UNITS = ["seconds", "minutes", "hours", "days"] as const;

export const monitorFormSchema = z
  .object({
    name: z.string().trim().min(1, "Monitor name is required."),
    desc: z.string().trim().optional(),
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
    }
  });

export type MonitorFormValues = z.infer<typeof monitorFormSchema>;

export function convertIntervalToSeconds(
  value: number,
  unit: IntervalUnit,
): number {
  return value * UNIT_MULTIPLIERS[unit];
}
