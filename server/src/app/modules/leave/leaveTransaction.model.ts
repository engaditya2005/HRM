import mongoose, { Document, Schema } from "mongoose";

/* ============================= */
/*  LEAVE TRANSACTION INTERFACE  */
/* ============================= */

export interface ILeaveTransaction extends Document {
  employee: mongoose.Types.ObjectId;
  company: mongoose.Types.ObjectId;
  branch?: mongoose.Types.ObjectId;
  leaveType: mongoose.Types.ObjectId;
  
  transactionType: "Credit" | "Debit" | "Adjustment";
  amount: number;
  balanceAfter: number;
  description: string;
  date: Date;
  
  // Optional reference if the transaction was caused by a specific leave application
  relatedLeave?: mongoose.Types.ObjectId;
  createdBy?: mongoose.Types.ObjectId;
}

/* ============================= */
/*            SCHEMA             */
/* ============================= */

const leaveTransactionSchema = new Schema<ILeaveTransaction>(
  {
    employee: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    company: {
      type: Schema.Types.ObjectId,
      ref: "Tenant",
      required: true,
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
    transactionType: {
      type: String,
      enum: ["Credit", "Debit", "Adjustment"],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    balanceAfter: {
      type: Number,
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    date: {
      type: Date,
      default: Date.now,
      required: true,
    },
    relatedLeave: {
      type: Schema.Types.ObjectId,
      ref: "Leave",
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

/* ============================= */
/*           INDEXES             */
/* ============================= */

leaveTransactionSchema.index({ employee: 1, leaveType: 1, date: -1 });
leaveTransactionSchema.index({ company: 1 });

const LeaveTransaction = mongoose.model<ILeaveTransaction>(
  "LeaveTransaction",
  leaveTransactionSchema
);

export default LeaveTransaction;
