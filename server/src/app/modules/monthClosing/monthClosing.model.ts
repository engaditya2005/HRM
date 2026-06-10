import mongoose, { Document, Schema } from "mongoose";

/* ============================= */
/*   MONTH CLOSING INTERFACE     */
/* ============================= */

export interface IMonthClosing extends Document {
  company: mongoose.Types.ObjectId;
  month: number;   // 1–12
  year: number;
  isClosed: boolean;
  closedBy?: mongoose.Types.ObjectId;
  closedAt?: Date;
  closingNote?: string;
  // Audit: who reopened (if ever allowed)
  reopenedBy?: mongoose.Types.ObjectId;
  reopenedAt?: Date;
  reopenNote?: string;
}

/* ============================= */
/*            SCHEMA             */
/* ============================= */

const monthClosingSchema = new Schema<IMonthClosing>(
  {
    company: {
      type: Schema.Types.ObjectId,
      ref: "Tenant",
      required: [true, "Company is required"],
    },
    month: {
      type: Number,
      required: true,
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: true,
    },
    isClosed: {
      type: Boolean,
      default: false,
    },
    closedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    closedAt: Date,
    closingNote: String,

    // Re-open audit trail (for Super Admin only)
    reopenedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    reopenedAt: Date,
    reopenNote: String,
  },
  { timestamps: true }
);

/* ============================= */
/*           INDEXES             */
/* ============================= */

// One record per company per month per year
monthClosingSchema.index({ company: 1, month: 1, year: 1 }, { unique: true });

const MonthClosing = mongoose.model<IMonthClosing>(
  "MonthClosing",
  monthClosingSchema
);

export default MonthClosing;
