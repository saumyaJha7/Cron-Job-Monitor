import mongoose, { Schema, type InferSchemaType } from "mongoose";

const heartbeatSchema = new Schema(
  {
    monitorId: {
      type: Schema.Types.ObjectId,
      ref: "Monitor",
      required: true,
    },
    receivedAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: false },
);

heartbeatSchema.index({ monitorId: 1, receivedAt: -1 });
heartbeatSchema.index({ receivedAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 });

export type HeartbeatAttributes = InferSchemaType<typeof heartbeatSchema>;

export const Heartbeat = mongoose.model("Heartbeat", heartbeatSchema);
