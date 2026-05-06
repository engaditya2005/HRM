import mongoose, { Document, Schema } from "mongoose";

export type BiometricCommandStatus =
  | "QUEUED"
  | "SENT"
  | "ACKNOWLEDGED"
  | "FAILED"
  | "CANCELLED";

export interface IBiometricEnrollmentCommand extends Document {
  deviceSN: string;
  company: mongoose.Types.ObjectId;
  branch?: mongoose.Types.ObjectId | null;
  employee?: mongoose.Types.ObjectId | null;
  commandType: "ENROLL_USER" | "DELETE_USER" | "SYNC_USER";
  commandText: string;
  payload?: Record<string, unknown>;
  status: BiometricCommandStatus;
  queuedAt: Date;
  sentAt?: Date | null;
  acknowledgedAt?: Date | null;
  responseText?: string | null;
  errorMessage?: string | null;
}

const biometricEnrollmentCommandSchema = new Schema<IBiometricEnrollmentCommand>(
  {
    deviceSN: { type: String, required: true, uppercase: true, trim: true, index: true },
    company: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    branch: { type: Schema.Types.ObjectId, ref: "Branch", default: null, index: true },
    employee: { type: Schema.Types.ObjectId, ref: "Employee", default: null, index: true },
    commandType: {
      type: String,
      enum: ["ENROLL_USER", "DELETE_USER", "SYNC_USER"],
      required: true,
      index: true,
    },
    commandText: { type: String, required: true, trim: true },
    payload: { type: Schema.Types.Mixed, default: null },
    status: {
      type: String,
      enum: ["QUEUED", "SENT", "ACKNOWLEDGED", "FAILED", "CANCELLED"],
      default: "QUEUED",
      index: true,
    },
    queuedAt: { type: Date, default: Date.now, index: true },
    sentAt: { type: Date, default: null },
    acknowledgedAt: { type: Date, default: null },
    responseText: { type: String, default: null },
    errorMessage: { type: String, default: null },
  },
  { timestamps: true }
);

biometricEnrollmentCommandSchema.index({
  deviceSN: 1,
  status: 1,
  queuedAt: 1,
});

const BiometricEnrollmentCommand = mongoose.model<IBiometricEnrollmentCommand>(
  "BiometricEnrollmentCommand",
  biometricEnrollmentCommandSchema
);

export default BiometricEnrollmentCommand;

