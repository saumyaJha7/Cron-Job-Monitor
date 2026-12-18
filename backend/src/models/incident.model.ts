import mongoose, { Schema, type InferSchemaType } from "mongoose";

const incidentSchema = new Schema(
  {
    monitorId: { type: Schema.Types.ObjectId, ref: "Monitor", required: true },
    startedAt: { type: Date, required: true },
    resolvedAt: {
      type: Date,
      default: null,
      validate: {
        validator(this: { startedAt: Date }, end: Date | null) {
          return end === null || end >= this.startedAt;
        },
        message: "Resolution cannot precede detection.",
      },
    },
  },
  { timestamps: false },
);

incidentSchema.index({ monitorId: 1, startedAt: -1 });
incidentSchema.index(
  { monitorId: 1 },
  { unique: true, partialFilterExpression: { resolvedAt: null } },
);

export type IncidentAttributes = InferSchemaType<typeof incidentSchema>;
export const Incident = mongoose.model("Incident", incidentSchema);
