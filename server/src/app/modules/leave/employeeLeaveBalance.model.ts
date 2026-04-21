import mongoose, { Document, Schema } from "mongoose";

/* ============================= */
/*  EMPLOYEE LEAVE BALANCE       */
/* ============================= */

export interface IEmployeeLeaveBalance extends Document {
  employee: mongoose.Types.ObjectId;
  company: mongoose.Types.ObjectId;
  branch?: mongoose.Types.ObjectId;
  leaveType: mongoose.Types.ObjectId;
  year: number;
  totalLeaves: number;
  usedLeaves: number;
  remainingLeaves: number;
}

/* ============================= */
/*            SCHEMA             */
/* ============================= */

const employeeLeaveBalanceSchema = new Schema<IEmployeeLeaveBalance>(
  {
    employee: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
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
    leaveType: {
      type: Schema.Types.ObjectId,
      ref: "LeaveType",
      required: true,
    },
    year: {
      type: Number,
      required: true,
      default: () => new Date().getFullYear(),
    },
    totalLeaves: {
      type: Number,
      required: true,
      min: 0,
    },
    usedLeaves: {
      type: Number,
      default: 0,
      min: 0,
    },
    remainingLeaves: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

/* ============================= */
/*           INDEXES             */
/* ============================= */

// Unique per employee per leave type per year
employeeLeaveBalanceSchema.index(
  { employee: 1, leaveType: 1, year: 1 },
  { unique: true }
);
employeeLeaveBalanceSchema.index({ company: 1, year: 1 });
employeeLeaveBalanceSchema.index({ branch: 1 });


const EmployeeLeaveBalance = mongoose.model<IEmployeeLeaveBalance>(
  "EmployeeLeaveBalance",
  employeeLeaveBalanceSchema
);

export default EmployeeLeaveBalance;
