import mongoose, { Schema, type InferSchemaType } from "mongoose";
import {
  MAX_DESC_LENGTH,
  MAX_GRACE_PERIOD_SECONDS,
  MAX_INTERVAL_SECONDS,
  MAX_NAME_LENGTH,
} from "../validators/monitor.validator.ts";

const MONITOR_STATUSES = ["pending", "healthy", "down"] as const;

const monitorSchema = new Schema(
  {
    userId: {
      type: String,
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: MAX_NAME_LENGTH,
    },

    desc: {
      type: String,
      trim: true,
      maxlength: MAX_DESC_LENGTH,
    },

    interval: {
      type: Number,
      required: true,
      min: 1,
      max: MAX_INTERVAL_SECONDS,
      validate: {
        validator: Number.isInteger,
        message: "{PATH} must be an integer.",
      },
    },

    gracePeriod: {
      type: Number,
      default: 60,
      min: 0,
      max: MAX_GRACE_PERIOD_SECONDS,
      validate: {
        validator: Number.isInteger,
        message: "{PATH} must be an integer.",
      },
    },

    notificationsEnabled: { type: Boolean, default: true },

    secretToken: {
      type: String,
      required: true,
      unique: true,
    },

    statusChangedAt: {
      type: Date,
      default: null,
    },

    lastPingedAt: {
      type: Date,
      default: null,
    },

    status: {
      type: String,
      enum: MONITOR_STATUSES,
      required: true,
      default: "pending",
    },
  },
  {
    timestamps: true,
  },
);

export type MonitorAttributes = InferSchemaType<typeof monitorSchema>;

export const Monitor = mongoose.model("Monitor", monitorSchema);
