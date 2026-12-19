import mongoose from "mongoose";
import { z } from "zod";

export const MAX_NAME_LENGTH = 120;
export const MAX_DESC_LENGTH = 500;
export const MAX_INTERVAL_SECONDS = 365 * 24 * 60 * 60; // 1 year
export const MAX_GRACE_PERIOD_SECONDS = 30 * 24 * 60 * 60; // 30 days

const monitorFields = z
  .object({
    notificationsEnabled: z.boolean(),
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
    interval: z
      .number()
      .int("Interval must be an integer.")
      .positive("Interval must be a positive integer in seconds.")
      .max(MAX_INTERVAL_SECONDS, `Interval must be at most ${MAX_INTERVAL_SECONDS} seconds (1 year).`),
    gracePeriod: z
      .number()
      .int("Grace period must be an integer.")
      .nonnegative("Grace period must be zero or a positive integer.")
      .max(MAX_GRACE_PERIOD_SECONDS, `Grace period must be at most ${MAX_GRACE_PERIOD_SECONDS} seconds (30 days).`),
  })
  .strict();

export const createMonitorSchema = monitorFields.extend({
  notificationsEnabled: z.boolean().default(true),
  gracePeriod: z
    .number()
    .int("Grace period must be an integer.")
    .nonnegative("Grace period must be zero or a positive integer.")
    .max(MAX_GRACE_PERIOD_SECONDS, `Grace period must be at most ${MAX_GRACE_PERIOD_SECONDS} seconds (30 days).`)
    .default(60),
});

export const updateMonitorSchema = monitorFields
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided.",
  });

export type CreateMonitorInput = z.infer<typeof createMonitorSchema>;
export type UpdateMonitorInput = z.infer<typeof updateMonitorSchema>;

export function isValidMonitorId(id: string): boolean {
  return mongoose.isObjectIdOrHexString(id);
}
