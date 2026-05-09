import mongoose, { Schema, Document } from "mongoose";

export interface IBiometricInboundEvent extends Document {
  eventType: string;
  deviceSN: string;
  table?: string | null;
  sourceIp: string;
  query: any;
  rawBody?: string | null;
  parsedLinesCount: number;
  status: string;
  note?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const BiometricInboundEventSchema = new Schema(
  {
    eventType: { type: String, required: true },
    deviceSN: { type: String, required: true },
    table: { type: String, default: null },
    sourceIp: { type: String, required: true },
    query: { type: Schema.Types.Mixed },
    rawBody: { type: String, default: null },
    parsedLinesCount: { type: Number, default: 0 },
    status: { type: String, required: true },
    note: { type: String, default: null },
  },
  { timestamps: true }
);

const BiometricInboundEvent = mongoose.model<IBiometricInboundEvent>(
  "BiometricInboundEvent",
  BiometricInboundEventSchema
);

export default BiometricInboundEvent;
