import mongoose, { Document, Schema } from "mongoose";

/* ============================= */
/*    LEAVE TYPE INTERFACE       */
/* ============================= */

export interface ILeaveType extends Document {
  company: mongoose.Types.ObjectId;
  branch?: mongoose.Types.ObjectId;      // null = company-level, set = branch-level
  name: string;                          // e.g. "Casual Leave", "Sick Leave"
  code: string;                          // e.g. "CL", "SL"
  totalLeaves: number;                   // max leaves per year
  description?: string;
  applicableBranches: mongoose.Types.ObjectId[];  // empty = ALL branches
  isAllBranches: boolean;               // true = auto-apply to all branches
  status: "Active" | "Inactive";
  createdBy: mongoose.Types.ObjectId;
  isDeleted: boolean;

  // Advanced Policy Fields
  monthlyAccrual: number;                // e.g. 1.25 per month
  monthlyCap: number | null;             // e.g. max 2 leaves per month
  sandwichRule: boolean;                 // true = weekends between leaves are counted
  allowNegativeBalance: boolean;         // true = can apply even if balance is 0
  carryForward: boolean;                 // true = unused leaves carry over
  maxCarryForward: number | null;        // limit on carried over leaves
  isPaid: boolean;                       // true = Paid Leave, false = LWP (Leave Without Pay)
  allowDuringProbation: boolean;         // true = can apply during probation period
  isProRata: boolean;                    // true = leaves calculated based on joining date
  minDaysPerRequest: number;             // minimum days allowed per request (e.g. 3 days for EL)
  waitingPeriodMonths: number;           // employment service waiting period in months before applying
  isCompOff: boolean;                    // true = compensatory off leave
  compOffExpiryDays?: number;            // number of days until a credited comp-off expires
}

/* ============================= */
/*            SCHEMA             */
/* ============================= */

const leaveTypeSchema = new Schema<ILeaveType>(
  {
    company: {
      type: Schema.Types.ObjectId,
      ref: "Tenant",
      required: [true, "Tenant is required"],
    },
    branch: {
      type: Schema.Types.ObjectId,
      ref: "Branch",
      default: null,
    },
    name: {
      type: String,
      required: [true, "Leave type name is required"],
      trim: true,
      maxlength: 100,
    },
    code: {
      type: String,
      required: [true, "Leave code is required"],
      trim: true,
      uppercase: true,
      maxlength: 10,
    },
    totalLeaves: {
      type: Number,
      required: [true, "Total leaves is required"],
      min: 0,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    applicableBranches: [
      {
        type: Schema.Types.ObjectId,
        ref: "Branch",
      },
    ],
    isAllBranches: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    // Advanced Policy Fields
    monthlyAccrual: {
      type: Number,
      default: 0,
    },
    monthlyCap: {
      type: Number,
      default: null,
    },
    sandwichRule: {
      type: Boolean,
      default: false,
    },
    allowNegativeBalance: {
      type: Boolean,
      default: false,
    },
    carryForward: {
      type: Boolean,
      default: false,
    },
    maxCarryForward: {
      type: Number,
      default: null,
    },
    isPaid: {
      type: Boolean,
      default: true,
    },
    allowDuringProbation: {
      type: Boolean,
      default: true, // Default to true to not break existing behavior
    },
    isProRata: {
      type: Boolean,
      default: false,
    },
    minDaysPerRequest: {
      type: Number,
      default: 1,
    },
    waitingPeriodMonths: {
      type: Number,
      default: 0,
    },
    isCompOff: {
      type: Boolean,
      default: false,
    },
    compOffExpiryDays: {
      type: Number,
      default: 60,
    },
  },
  {
    timestamps: true,
  }
);

/* ============================= */
/*           INDEXES             */
/* ============================= */

leaveTypeSchema.index(
  { company: 1, branch: 1, code: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);
leaveTypeSchema.index({ company: 1, status: 1 });

const LeaveType = mongoose.model<ILeaveType>("LeaveType", leaveTypeSchema);

export default LeaveType;
