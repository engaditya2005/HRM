import mongoose, { Document, Schema } from "mongoose";

export interface IBiometricInboundEvent extends Document {
  eventType: "HANDSHAKE" | "PUNCH" | "GET_REQUEST" | "DEVICE_CMD";
  deviceSN: string;
  table?: string | null;
  sourceIp?: string | null;
  query?: Record<string, unknown>;
  rawBody?: string | null;
  parsedLinesCount?: number;
  status: "OK" | "FORBIDDEN" | "ERROR";
  note?: string | null;
}

const biometricInboundEventSchema = new Schema<IBiometricInboundEvent>(
  {
    eventType: {
      type: String,
      enum: ["HANDSHAKE", "PUNCH", "GET_REQUEST", "DEVICE_CMD"],
      required: true,
      index: true,
    },
    deviceSN: { type: String, required: true, index: true },
    table: { type: String, default: null, index: true },
    sourceIp: { type: String, default: null },
    query: { type: Schema.Types.Mixed, default: null },
    rawBody: { type: String, default: null },
    parsedLinesCount: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["OK", "FORBIDDEN", "ERROR"],
      default: "OK",
      index: true,
    },
    note: { type: String, default: null },
  },
  { timestamps: true }
);

biometricInboundEventSchema.index({ createdAt: -1, deviceSN: 1 });
biometricInboundEventSchema.index({ eventType: 1, table: 1, createdAt: -1 });

const BiometricInboundEvent = mongoose.model<IBiometricInboundEvent>(
  "BiometricInboundEvent",
  biometricInboundEventSchema
);

export default BiometricInboundEvent;
