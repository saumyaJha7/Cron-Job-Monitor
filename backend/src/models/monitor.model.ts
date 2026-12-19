import mongoose, { Schema, type InferSchemaType } from "mongoose";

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
    },

    desc: {
      type: String,
      trim: true,
    },

    interval: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: "{PATH} must be an integer.",
      },
    },

    gracePeriod: {
      type: Number,
      default: 60,
      min: 0,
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
