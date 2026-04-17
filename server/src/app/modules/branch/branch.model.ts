import mongoose, { Document, Schema } from "mongoose";

/* ============================= */
/*       BRANCH INTERFACE        */
/* ============================= */

export interface IBranch extends Document {
  name: string;
  code: string;
  company: mongoose.Types.ObjectId;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  latitude: number;
  longitude: number;
  radius: number;
  adminRole?: "JUNIOR_ADMIN" | "HR";
  isHeadOffice: boolean;
  isActive: boolean;
  isDeleted: boolean;
  createdBy: mongoose.Types.ObjectId;
}

/* ============================= */
/*            SCHEMA             */
/* ============================= */

const branchSchema = new Schema<IBranch>(
  {
    name: {
      type: String,
      required: [true, "Branch name is required"],
      trim: true,
      maxlength: 100,
    },
    code: {
      type: String,
      required: [true, "Branch code is required"],
      uppercase: true,
      trim: true,
      maxlength: 20,
    },
    company: {
      type: Schema.Types.ObjectId,
      ref: "Tenant",
      required: [true, "Tenant is required"],
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
    },
    address: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    latitude: {
      type: Number,
      required: [true, "Latitude is required"],
    },

    longitude: {
      type: Number,
      required: [true, "Longitude is required"],
    },

    radius: {
      type: Number,
      required: [true, "Radius is required"],
      default: 10
    },
    adminRole: {
      type: String,
      enum: ["JUNIOR_ADMIN", "HR"],
      default: "JUNIOR_ADMIN",
    },
    city: {
      type: String,
      trim: true,
    },
    state: {
      type: String,
      trim: true,
    },
    country: {
      type: String,
      trim: true,
      default: "India",
    },
    pincode: {
      type: String,
      trim: true,
    },
    isHeadOffice: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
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

// Unique code per company
branchSchema.index({ company: 1, code: 1 }, { unique: true });
branchSchema.index({ company: 1 });
branchSchema.index({ isActive: 1 });
branchSchema.index({ company: 1, isDeleted: 1, createdAt: -1 });
branchSchema.index({ company: 1, isDeleted: 1, isActive: 1 });

const Branch = mongoose.model<IBranch>("Branch", branchSchema);

export default Branch;

