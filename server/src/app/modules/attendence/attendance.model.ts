import mongoose, { Document, Schema } from "mongoose";

/* ============================= */
/*     ATTENDANCE INTERFACE      */
/* ============================= */

export interface IAttendance extends Document {
  employee: mongoose.Types.ObjectId;
  // Snapshot fields — preserved even if the employee is later deleted
  employeeName?: string;
  employeeCode?: string;
  company: mongoose.Types.ObjectId;
  branch?: mongoose.Types.ObjectId;
  department?: mongoose.Types.ObjectId;
  date: Date;

  // Check In Details
  checkIn?: Date;
  checkInLocation?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  checkInImage?: string;
  checkInDevice?: string;
  checkInMethod: "Mobile" | "Biometric" | "Web" | "Manual";

  // Check Out Details
  checkOut?: Date;
  checkOutLocation?: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  checkOutImage?: string;
  checkOutDevice?: string;
  checkOutMethod?: "Mobile" | "Biometric" | "Web" | "Manual";

  // Working Hours
  totalHours?: number;
  overtimeHours?: number;
  breakDuration?: number;   // allowed break from shift (minutes)

  // Break Sessions (for Regular shift break-in/break-out)
  breaks?: {
    breakIn: Date;
    breakOut?: Date;
    duration?: number; // minutes
  }[];
  totalBreakUsed?: number;  // cumulative break minutes used today
  shiftBreakAllowance?: number; // allowed break from shift (minutes)

  // Status
  status: "Present" | "Absent" | "Half-Day" | "Late" | "On-Leave" | "Holiday" | "Week-Off" | "MCO";
  isLate: boolean;
  lateMinutes?: number;
  isEarlyLeave: boolean;
  earlyLeaveMinutes?: number;

  // Overtime Details
  otStatus?: "NONE" | "PENDING" | "APPROVED" | "REJECTED";
  otApprovedHours?: number;
  otApprovedBy?: mongoose.Types.ObjectId;
  otNotes?: string;

  // Regularization
  isRegularized: boolean;
  regularizationReason?: string;
  regularizedBy?: mongoose.Types.ObjectId;
  regularizedAt?: Date;
  manualStatusOverride?: boolean;

  // Notes
  notes?: string;

  createdBy: mongoose.Types.ObjectId;

  // Multi-punch support (Break Shifts)
  punches?: {
    punchType: "IN" | "OUT";
    time: Date;
    location?: {
      latitude: number;
      longitude: number;
      address?: string;
    };
    method?: string;
    note?: string;
  }[];
}

/* ============================= */
/*            SCHEMA             */
/* ============================= */

const attendanceSchema = new Schema<IAttendance>(
  {
    employee: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: [true, "Employee is required"],
    },
    // Snapshot: store name at the time of record creation so it survives employee deletion
    employeeName: {
      type: String,
      trim: true,
    },
    employeeCode: {
      type: String,
      trim: true,
    },
    company: {
      type: Schema.Types.ObjectId,
      ref: "Tenant",
      required: [true, "Tenant is required"],
    },
    branch: {
      type: Schema.Types.ObjectId,
      ref: "Branch",
    },
    department: {
      type: Schema.Types.ObjectId,
      ref: "Department",
    },
    date: {
      type: Date,
      required: [true, "Date is required"],
    },

    // Check In
    checkIn: {
      type: Date,
    },
    checkInLocation: {
      latitude: Number,
      longitude: Number,
      address: String,
    },
    checkInImage: String,
    checkInDevice: String,
    checkInMethod: {
      type: String,
      enum: ["Mobile", "Biometric", "Web", "Manual"],
      default: "Mobile",
    },

    // Check Out
    checkOut: {
      type: Date,
    },
    checkOutLocation: {
      latitude: Number,
      longitude: Number,
      address: String,
    },
    checkOutImage: String,
    checkOutDevice: String,
    checkOutMethod: {
      type: String,
      enum: ["Mobile", "Biometric", "Web", "Manual"],
    },

    // Working Hours
    totalHours: {
      type: Number,
      default: 0,
    },
    overtimeHours: {
      type: Number,
      default: 0,
    },
    breakDuration: {
      type: Number,
      default: 0,
    },
    // Break sessions for Regular shift
    breaks: [
      {
        breakIn: { type: Date, required: true },
        breakOut: { type: Date, default: null },
        duration: { type: Number, default: 0 }, // minutes
      },
    ],
    totalBreakUsed: {
      type: Number,
      default: 0,
    },
    shiftBreakAllowance: {
      type: Number,
      default: 0,
    },

    // Status
    status: {
      type: String,
      enum: ["Present", "Absent", "Half-Day", "Late", "On-Leave", "Holiday", "Week-Off", "MCO"],
      default: "Present",
    },
    isLate: {
      type: Boolean,
      default: false,
    },
    lateMinutes: {
      type: Number,
      default: 0,
    },
    isEarlyLeave: {
      type: Boolean,
      default: false,
    },
    earlyLeaveMinutes: {
      type: Number,
      default: 0,
    },

    // Overtime Details
    otStatus: {
      type: String,
      enum: ["NONE", "PENDING", "APPROVED", "REJECTED"],
      default: "NONE",
    },
    otApprovedHours: {
      type: Number,
      default: 0,
    },
    otApprovedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    otNotes: String,

    // Regularization
    isRegularized: {
      type: Boolean,
      default: false,
    },
    regularizationReason: String,
    regularizedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    regularizedAt: Date,
    manualStatusOverride: {
      type: Boolean,
      default: false,
    },

    // Notes
    notes: String,

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    // Multi-punch tracking
    punches: [
      {
        punchType: { type: String, enum: ["IN", "OUT"] },
        time: { type: Date, default: Date.now },
        location: {
          latitude: Number,
          longitude: Number,
          address: String,
        },
        method: String,
        note: String,
      },
    ],
  },
  {
    timestamps: true,
  }
);

/* ============================= */
/*           INDEXES             */
/* ============================= */

// Unique attendance per employee per day
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });
attendanceSchema.index({ company: 1, date: 1 });
attendanceSchema.index({ employee: 1 });
attendanceSchema.index({ status: 1 });

const Attendance = mongoose.model<IAttendance>("Attendance", attendanceSchema);

export default Attendance;
