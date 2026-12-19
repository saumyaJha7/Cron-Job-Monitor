import mongoose from "mongoose";
import { z } from "zod";

const monitorFields = z
  .object({
    notificationsEnabled: z.boolean(),
    name: z.string().trim().min(1, "Monitor name is required."),
    desc: z.string().trim().optional(),
    interval: z
      .number()
      .int("Interval must be an integer.")
      .positive("Interval must be a positive integer in seconds."),
    gracePeriod: z
      .number()
      .int("Grace period must be an integer.")
      .nonnegative("Grace period must be zero or a positive integer."),
  })
  .strict();

export const createMonitorSchema = monitorFields.extend({
  notificationsEnabled: z.boolean().default(true),
  gracePeriod: z
    .number()
    .int("Grace period must be an integer.")
    .nonnegative("Grace period must be zero or a positive integer.")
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
