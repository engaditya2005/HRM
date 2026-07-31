import mongoose, { Document, Schema } from "mongoose";

/* ============================= */
/*   SALARY STRUCTURE INTERFACE  */
/* ============================= */

export interface ISalaryStructure extends Document {
  name: string;
  company: mongoose.Types.ObjectId;
  branch?: mongoose.Types.ObjectId;

  // Earnings (Fixed ₹ values)
  hraPercent: number;          // fixed ₹ (e.g. 6000)
  daPercent: number;           // fixed ₹ (e.g. 1500)
  specialAllowancePercent: number; // fixed ₹ (e.g. 2250)

  conveyanceAllowance: number; // fixed ₹ (e.g. 1600)
  medicalAllowance: number;    // fixed ₹ (e.g. 1250)
  otherAllowances: number;     // fixed ₹
  hraType?: 'Flat' | 'Percentage';
  daType?: 'Flat' | 'Percentage';
  specialAllowanceType?: 'Flat' | 'Percentage';
  conveyanceAllowanceType?: 'Flat' | 'Percentage';
  medicalAllowanceType?: 'Flat' | 'Percentage';
  otherAllowancesType?: 'Flat' | 'Percentage';

  // Custom Allowances
  customAllowances: {
    name: string;
    amount: number;
    type: 'Flat' | 'Percentage';
  }[];

  // Deductions — percentages
  pfPercent: number;           // % of basic (e.g. 12)
  esiPercent: number;          // % of gross (e.g. 0.75) — applicable if gross <= esiThreshold
  esiThreshold: number;        // Gross salary limit for ESI eligibility (e.g. 21000)

  // Fixed deductions (absolute amounts)
  professionalTax: number;     // fixed ₹ per month (e.g. 200)
  professionalTaxState?: string; // State for automatic calculation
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

    // Earnings (Fixed ₹ values)
    hraPercent: {
      type: Number,
      default: 4000,
      min: 0,
    },
    daPercent: {
      type: Number,
      default: 1500,
      min: 0,
    },
    specialAllowancePercent: {
      type: Number,
      default: 2250,
      min: 0,
    },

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
    hraType: {
      type: String,
      enum: ['Flat', 'Percentage'],
      default: 'Flat',
    },
    daType: {
      type: String,
      enum: ['Flat', 'Percentage'],
      default: 'Flat',
    },
    specialAllowanceType: {
      type: String,
      enum: ['Flat', 'Percentage'],
      default: 'Flat',
    },
    conveyanceAllowanceType: {
      type: String,
      enum: ['Flat', 'Percentage'],
      default: 'Flat',
    },
    medicalAllowanceType: {
      type: String,
      enum: ['Flat', 'Percentage'],
      default: 'Flat',
    },
    otherAllowancesType: {
      type: String,
      enum: ['Flat', 'Percentage'],
      default: 'Flat',
    },

    // Custom Allowances
    customAllowances: [
      {
        name: { type: String, required: true },
        amount: { type: Number, required: true, default: 0, min: 0 },
        type: { type: String, enum: ['Flat', 'Percentage'], default: 'Flat' },
      }
    ],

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
    professionalTaxState: {
      type: String,
      default: 'None',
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
