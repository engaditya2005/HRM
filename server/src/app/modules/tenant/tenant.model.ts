import mongoose, { Document, Schema } from "mongoose";

export interface ITenant extends Document {
  name: string;
  code: string;
  email: string;
  phone?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  radius?: number;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  logo?: string;
  letterSignature?: string;
  letterFooter?: string;
  letterPhone?: string;
  letterEmail?: string;
  letterCIN?: string;
  website?: string;
  gstNumber?: string;
  panNumber?: string;
  registrationNumber?: string;
  establishedDate?: Date;
  employeeCount?: number;
  isActive: boolean;
  isDeleted: boolean;
  isOvertimeEnabled?: boolean;
  otMinMinutes?: number;
  otApprovalRequired?: boolean;
  otMultiplier?: number;
  createdBy: mongoose.Types.ObjectId;
}

const tenantSchema = new Schema<ITenant>(
  {
    name: {
      type: String,
      required: [true, "Tenant name is required"],
      trim: true,
      maxlength: 100,
    },
    code: {
      type: String,
      required: [true, "Tenant code is required"],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 20,
    },
    email: {
      type: String,
      required: [true, "Tenant email is required"],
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
    },
    longitude: {
      type: Number,
    },
    radius: {
      type: Number,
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
    logo: {
      type: String,
    },
    letterSignature: {
      type: String,
    },
    letterFooter: {
      type: String,
      trim: true,
    },
    letterPhone: {
      type: String,
      trim: true,
    },
    letterEmail: {
      type: String,
      trim: true,
    },
    letterCIN: {
      type: String,
      trim: true,
    },
    website: {
      type: String,
      trim: true,
    },
    gstNumber: {
      type: String,
      trim: true,
    },
    panNumber: {
      type: String,
      trim: true,
    },
    registrationNumber: {
      type: String,
      trim: true,
    },
    establishedDate: {
      type: Date,
    },
    employeeCount: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    isOvertimeEnabled: {
      type: Boolean,
      default: false,
    },
    otMinMinutes: {
      type: Number,
      default: 60,
    },
    otApprovalRequired: {
      type: Boolean,
      default: true,
    },
    otMultiplier: {
      type: Number,
      default: 1.5,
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

tenantSchema.index({ email: 1 });
tenantSchema.index({ isActive: 1 });
tenantSchema.index({ isDeleted: 1 });
tenantSchema.index({ isDeleted: 1, createdAt: -1 });
tenantSchema.index({ isDeleted: 1, isActive: 1, createdAt: -1 });

const Tenant = mongoose.model<ITenant>("Tenant", tenantSchema, "companies");

export default Tenant;

