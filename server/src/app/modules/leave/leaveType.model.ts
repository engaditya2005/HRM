import mongoose, { Document, Schema } from "mongoose";

/* ============================= */
/*    LEAVE TYPE INTERFACE       */
/* ============================= */

export interface ILeaveType extends Document {
  company: mongoose.Types.ObjectId;
  name: string;                          // e.g. "Casual Leave", "Sick Leave"
  code: string;                          // e.g. "CL", "SL"
  totalLeaves: number;                   // max leaves per year
  description?: string;
  applicableBranches: mongoose.Types.ObjectId[];  // empty = ALL branches
  isAllBranches: boolean;               // true = auto-apply to all branches
  status: "Active" | "Inactive";
  createdBy: mongoose.Types.ObjectId;
  isDeleted: boolean;
}

/* ============================= */
/*            SCHEMA             */
/* ============================= */

const leaveTypeSchema = new Schema<ILeaveType>(
  {
    company: {
      type: Schema.Types.ObjectId,
      ref: "Company",
      required: [true, "Company is required"],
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
  },
  {
    timestamps: true,
  }
);

/* ============================= */
/*           INDEXES             */
/* ============================= */

leaveTypeSchema.index({ company: 1, code: 1 }, { unique: true });
leaveTypeSchema.index({ company: 1, status: 1 });

const LeaveType = mongoose.model<ILeaveType>("LeaveType", leaveTypeSchema);

export default LeaveType;
