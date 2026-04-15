import mongoose, { Document, Schema } from "mongoose";

/* ============================= */
/*   ATTENDANCE PUNCH INTERFACE  */
/* ============================= */

export interface IAttendancePunch extends Document {
  employee: mongoose.Types.ObjectId;
  company: mongoose.Types.ObjectId;
  branch?: mongoose.Types.ObjectId;

  // Date only (start of day) — for grouping all punches of one day
  date: Date;

  // The actual punch timestamp
  timestamp: Date;

  // IN = arriving, OUT = leaving
  type: "IN" | "OUT";

  // Auto-assigned sequence (0=1st punch, 1=2nd, ...)
  punchIndex: number;

  // Location at time of punch
  location?: {
    latitude: number;
    longitude: number;
    address?: string;
  };

  method: "Web" | "Mobile" | "Biometric" | "Manual";

  // If admin manually added/edited this punch
  isManual: boolean;
  manualReason?: string;

  createdBy: mongoose.Types.ObjectId;
}

/* ============================= */
/*           SCHEMA              */
/* ============================= */

const attendancePunchSchema = new Schema<IAttendancePunch>(
  {
    employee: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    company: {
      type: Schema.Types.ObjectId,
      ref: "Company",
      required: true,
    },
    branch: {
      type: Schema.Types.ObjectId,
      ref: "Branch",
    },
    date: {
      type: Date,
      required: true,
    },
    timestamp: {
      type: Date,
      required: true,
    },
    type: {
      type: String,
      enum: ["IN", "OUT"],
      required: true,
    },
    punchIndex: {
      type: Number,
      required: true,
      min: 0,
    },
    location: {
      latitude: Number,
      longitude: Number,
      address: String,
    },
    method: {
      type: String,
      enum: ["Web", "Mobile", "Biometric", "Manual"],
      default: "Web",
    },
    isManual: {
      type: Boolean,
      default: false,
    },
    manualReason: {
      type: String,
      trim: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

/* ============================= */
/*           INDEXES             */
/* ============================= */

// Fast lookup: all punches of an employee on a date
attendancePunchSchema.index({ employee: 1, date: 1 });

// Ensure no duplicate punch index per employee per day
attendancePunchSchema.index(
  { employee: 1, date: 1, punchIndex: 1 },
  { unique: true }
);

attendancePunchSchema.index({ company: 1, date: 1 });

const AttendancePunch = mongoose.model<IAttendancePunch>(
  "AttendancePunch",
  attendancePunchSchema
);

export default AttendancePunch;
