import mongoose, { Document, Schema } from "mongoose";

/* ============================= */
/*   SALARY STRUCTURE INTERFACE  */
/* ============================= */

export interface ISalaryStructure extends Document {
  name: string;
  company: mongoose.Types.ObjectId;
  branch?: mongoose.Types.ObjectId;

  // Earnings — percentages of basic salary
  hraPercent: number;          // % of basic (e.g. 40)
  daPercent: number;           // % of basic (e.g. 10)
  specialAllowancePercent: number; // % of basic (e.g. 15)

  // Fixed earnings (absolute amounts)
  conveyanceAllowance: number; // fixed ₹ (e.g. 1600)
  medicalAllowance: number;    // fixed ₹ (e.g. 1250)
  otherAllowances: number;     // fixed ₹

  // Deductions — percentages
  pfPercent: number;           // % of basic (e.g. 12)
  esiPercent: number;          // % of gross (e.g. 0.75) — applicable if gross <= esiThreshold
  esiThreshold: number;        // Gross salary limit for ESI eligibility (e.g. 21000)

  // Fixed deductions (absolute amounts)
  professionalTax: number;     // fixed ₹ per month (e.g. 200)
  tds: number;                 // fixed ₹ per month (0 for auto calc)

  // Flags
  isDefault: boolean;          // If true, used when no specific structure assigned
  isActive: boolean;

  description?: string;
  createdBy: mongoose.Types.ObjectId;
}

/* ============================= */
/*            SCHEMA             */
/* ============================= */

const salaryStructureSchema = new Schema<ISalaryStructure>(
  {
    name: {
      type: String,
      required: [true, "Structure name is required"],
      trim: true,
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

    // Earnings (% of basic)
    hraPercent: {
      type: Number,
      default: 40,
      min: 0,
      max: 100,
    },
    daPercent: {
      type: Number,
      default: 10,
      min: 0,
      max: 100,
    },
    specialAllowancePercent: {
      type: Number,
      default: 15,
      min: 0,
      max: 100,
    },

    // Fixed earnings
    conveyanceAllowance: {
      type: Number,
      default: 1600,
      min: 0,
    },
    medicalAllowance: {
      type: Number,
      default: 1250,
      min: 0,
    },
    otherAllowances: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Deductions (%)
    pfPercent: {
      type: Number,
      default: 12,
      min: 0,
      max: 100,
    },
    esiPercent: {
      type: Number,
      default: 0.75,
      min: 0,
      max: 100,
    },
    esiThreshold: {
      type: Number,
      default: 21000,
      min: 0,
    },

    // Fixed deductions
    professionalTax: {
      type: Number,
      default: 200,
      min: 0,
    },
    tds: {
      type: Number,
      default: 0,
      min: 0,
    },

    isDefault: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    description: {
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

salaryStructureSchema.index({ company: 1, isActive: 1 });
salaryStructureSchema.index({ company: 1, isDefault: 1 });

const SalaryStructure = mongoose.model<ISalaryStructure>(
  "SalaryStructure",
  salaryStructureSchema
);

export default SalaryStructure;
