import mongoose, { Document, Schema } from "mongoose";

/**
 * BiometricPunchLog
 * -----------------
 * Stores every raw punch received from the eSSL machine via HTTP Push.
 * This acts as an audit trail even if the attendance processing fails.
 */
export interface IBiometricPunchLog extends Document {
  deviceSN: string;           // Machine serial number
  enrollNo: string;           // Employee enroll number in the machine
  punchTime: Date;            // Exact time of finger punch
  punchState: number;         // 0 = Check-In, 1 = Check-Out, 4 = Break-In, 5 = Break-Out
  verifyMethod: number;       // 1 = Fingerprint, 3 = Card, etc.
  rawLine: string;            // Original raw line from machine
  processed: boolean;         // Whether attendance was recorded
  processingStatus: "PROCESSED" | "BLOCKED" | "FAILED";
  blockReason?: string;
  processingError?: string;   // Error if processing failed
  attendanceId?: mongoose.Types.ObjectId; // Link to created attendance record
  company?: mongoose.Types.ObjectId;
}

const biometricPunchLogSchema = new Schema<IBiometricPunchLog>(
  {
    deviceSN: { type: String, required: true, index: true },
    enrollNo: { type: String, required: true, index: true },
    punchTime: { type: Date, required: true },
    punchState: { type: Number, default: 0 },
    verifyMethod: { type: Number, default: 1 },
    rawLine: { type: String },
    processed: { type: Boolean, default: false, index: true },
    processingStatus: {
      type: String,
      enum: ["PROCESSED", "BLOCKED", "FAILED"],
      default: "FAILED",
      index: true,
    },
    blockReason: { type: String, index: true },
    processingError: { type: String },
    attendanceId: { type: Schema.Types.ObjectId, ref: "Attendance" },
    company: { type: Schema.Types.ObjectId, ref: "Tenant" },
  },
  { timestamps: true }
);

biometricPunchLogSchema.index(
  { deviceSN: 1, enrollNo: 1, punchTime: 1, punchState: 1 },
  { unique: true }
);
biometricPunchLogSchema.index({ company: 1, processingStatus: 1, enrollNo: 1, punchTime: -1 });

const BiometricPunchLog = mongoose.model<IBiometricPunchLog>(
  "BiometricPunchLog",
  biometricPunchLogSchema
);

export default BiometricPunchLog;
