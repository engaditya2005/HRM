import mongoose, { Document, Schema } from "mongoose";

/* ============================= */
/*       LEAVE INTERFACE         */
/* ============================= */

export interface ILeave extends Document {
  employee: mongoose.Types.ObjectId;
  company: mongoose.Types.ObjectId;
  branch?: mongoose.Types.ObjectId;

  // Reference to dynamic LeaveType created by admin (Optional for hardcoded LWP)
  leaveType?: mongoose.Types.ObjectId;
  leaveTypeName?: string; // denormalized for display

  startDate: Date;
  endDate: Date;
  totalDays: number;
  isHalfDay: boolean;
  halfDayType?: "First-Half" | "Second-Half";

  reason: string;
  attachments?: string[];

  // Payroll / Policy tracking
  isLWP: boolean;
  lwpDays: number;
  adminOverride: boolean;

  // Approval
  status: "Pending" | "Approved" | "Rejected" | "Cancelled";
  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
  rejectionReason?: string;
  approvalComment?: string;

  // If cancelled
  cancelledBy?: mongoose.Types.ObjectId;
  cancelledAt?: Date;
  cancellationReason?: string;

  createdBy: mongoose.Types.ObjectId;
}

/* ============================= */
/*            SCHEMA             */
/* ============================= */

const leaveSchema = new Schema<ILeave>(
  {
    employee: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: [true, "Employee is required"],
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

    // Dynamic leave type reference
    leaveType: {
      type: Schema.Types.ObjectId,
      ref: "LeaveType",
      required: false,
    },
    leaveTypeName: {
      type: String,
      trim: true,
    },

    startDate: {
      type: Date,
      required: [true, "Start date is required"],
    },
    endDate: {
      type: Date,
      required: [true, "End date is required"],
    },
    totalDays: {
      type: Number,
      required: true,
      min: 0.5,
    },
    isHalfDay: {
      type: Boolean,
      default: false,
    },
    halfDayType: {
      type: String,
      enum: ["First-Half", "Second-Half"],
    },

    reason: {
      type: String,
      required: [true, "Reason is required"],
      trim: true,
      maxlength: 1000,
    },
    attachments: [String],

    isLWP: {
      type: Boolean,
      default: false,
    },
    lwpDays: {
      type: Number,
      default: 0,
    },
    adminOverride: {
      type: Boolean,
      default: false,
    },

    // Approval
    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected", "Cancelled"],
      default: "Pending",
    },
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    approvedAt: Date,
    rejectionReason: String,
    approvalComment: String,

    // Cancellation
    cancelledBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    cancelledAt: Date,
    cancellationReason: String,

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

leaveSchema.index({ employee: 1, startDate: 1 });
leaveSchema.index({ company: 1, status: 1 });
leaveSchema.index({ status: 1 });
leaveSchema.index({ leaveType: 1 });

const Leave = mongoose.model<ILeave>("Leave", leaveSchema);

export default Leave;
