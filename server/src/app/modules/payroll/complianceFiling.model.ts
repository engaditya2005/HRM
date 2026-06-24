import mongoose, { Document, Schema } from "mongoose";

export interface IComplianceFiling extends Document {
  company: mongoose.Types.ObjectId;
  month: number;
  year: number;
  pfStatus: "Pending" | "Filed";
  pfFiledAt?: Date;
  pfFiledBy?: mongoose.Types.ObjectId;
  esiStatus: "Pending" | "Filed";
  esiFiledAt?: Date;
  esiFiledBy?: mongoose.Types.ObjectId;
}

const complianceFilingSchema = new Schema<IComplianceFiling>(
  {
    company: {
      type: Schema.Types.ObjectId,
      ref: "Tenant",
      required: [true, "Tenant is required"],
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
    pfStatus: {
      type: String,
      enum: ["Pending", "Filed"],
      default: "Pending",
    },
    pfFiledAt: Date,
    pfFiledBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    esiStatus: {
      type: String,
      enum: ["Pending", "Filed"],
      default: "Pending",
    },
    esiFiledAt: Date,
    esiFiledBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
  },
  {
    timestamps: true,
  }
);

// Ensure unique entry per company per month/year
complianceFilingSchema.index({ company: 1, month: 1, year: 1 }, { unique: true });

const ComplianceFiling = mongoose.model<IComplianceFiling>(
  "ComplianceFiling",
  complianceFilingSchema
);

export default ComplianceFiling;
