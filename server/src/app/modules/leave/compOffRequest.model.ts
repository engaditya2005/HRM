import mongoose, { Document, Schema } from "mongoose";

export interface ICompOffRequest extends Document {
  employee: mongoose.Types.ObjectId;
  company: mongoose.Types.ObjectId;
  branch?: mongoose.Types.ObjectId;
  leaveType: mongoose.Types.ObjectId;
  workedDate: Date;
  duration: "Full-Day" | "Half-Day";
  notes?: string;
  status: "Pending" | "Approved" | "Rejected";
  approvedBy?: mongoose.Types.ObjectId;
  approvedAt?: Date;
  rejectionReason?: string;
  expiryDate?: Date;
  isExpired: boolean;
}

const compOffRequestSchema = new Schema<ICompOffRequest>(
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
      default: null,
    },
    leaveType: {
      type: Schema.Types.ObjectId,
      ref: "LeaveType",
      required: true,
    },
    workedDate: {
      type: Date,
      required: true,
    },
    duration: {
      type: String,
      enum: ["Full-Day", "Half-Day"],
      default: "Full-Day",
    },
    notes: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected"],
      default: "Pending",
    },
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    approvedAt: {
      type: Date,
    },
    rejectionReason: {
      type: String,
    },
    expiryDate: {
      type: Date,
    },
    isExpired: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const CompOffRequest = mongoose.model<ICompOffRequest>("CompOffRequest", compOffRequestSchema);
export default CompOffRequest;
