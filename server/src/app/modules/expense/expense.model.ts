import mongoose, { Document, Schema } from "mongoose";

/* ============================= */
/*    EXPENSE CLAIM INTERFACE    */
/* ============================= */

export interface IExpenseClaim extends Document {
  employee: mongoose.Types.ObjectId;
  company: mongoose.Types.ObjectId;
  branch?: mongoose.Types.ObjectId;
  title: string;
  category: "Travel" | "Food" | "Internet" | "Client Meeting" | "Medical" | "Other";
  amount: number;
  expenseDate: Date;
  description?: string;
  receiptUrl?: string;
  receiptOriginalName?: string;

  // Status lifecycle: Pending → Approved / Rejected → (Resubmit) → Pending → Approved
  status: "Pending" | "Approved" | "Rejected";
  rejectionReason?: string;

  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;

  // Payroll integration
  isReimbursed: boolean;
  reimbursementPayroll?: mongoose.Types.ObjectId;
  includeInPayroll: boolean;

  submittedAt: Date;

  // Full revision trail
  revisionHistory?: {
    changedAt: Date;
    oldStatus: string;
    note?: string;
  }[];
}

/* ============================= */
/*            SCHEMA             */
/* ============================= */

const expenseSchema = new Schema<IExpenseClaim>(
  {
    employee: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
      required: [true, "Employee is required"],
    },
    company: {
      type: Schema.Types.ObjectId,
      ref: "Tenant",
      required: [true, "Company is required"],
    },
    branch: {
      type: Schema.Types.ObjectId,
      ref: "Branch",
    },

    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
    },
    category: {
      type: String,
      enum: ["Travel", "Food", "Internet", "Client Meeting", "Medical", "Other"],
      required: [true, "Category is required"],
    },
    amount: {
      type: Number,
      required: [true, "Amount is required"],
      min: [1, "Amount must be at least 1"],
    },
    expenseDate: {
      type: Date,
      required: [true, "Expense date is required"],
    },
    description: {
      type: String,
      trim: true,
    },

    // Receipt / bill document
    receiptUrl: String,
    receiptOriginalName: String,

    // Approval workflow
    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending",
    },
    rejectionReason: String,
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    approvedAt: Date,

    // Payroll reimbursement tracking
    isReimbursed: {
      type: Boolean,
      default: false,
    },
    reimbursementPayroll: {
      type: Schema.Types.ObjectId,
      ref: "Payroll",
    },
    includeInPayroll: {
      type: Boolean,
      default: true,
    },

    submittedAt: {
      type: Date,
      default: Date.now,
    },

    // Revision history (tracks every reject/resubmit cycle)
    revisionHistory: [
      {
        changedAt: { type: Date, default: Date.now },
        oldStatus: { type: String },
        note: { type: String },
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

expenseSchema.index({ company: 1, status: 1 });
expenseSchema.index({ employee: 1, status: 1 });
expenseSchema.index({ company: 1, isReimbursed: 1 });

const ExpenseClaim = mongoose.model<IExpenseClaim>("ExpenseClaim", expenseSchema);

export default ExpenseClaim;
