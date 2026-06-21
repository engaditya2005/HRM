import mongoose, { Document, Schema } from "mongoose";

/* ============================= */
/*     DEPARTMENT INTERFACE      */
/* ============================= */

export interface IDepartment extends Document {
  name: string;
  code: string;
  company: mongoose.Types.ObjectId;
  branch?: mongoose.Types.ObjectId | null;
  description?: string;
  headOfDepartment?: mongoose.Types.ObjectId;
  isActive: boolean;
  isDeleted: boolean;
  createdBy: mongoose.Types.ObjectId;
}

/* ============================= */
/*            SCHEMA             */
/* ============================= */

const departmentSchema = new Schema<IDepartment>(
  {
    name: {
      type: String,
      required: [true, "Department name is required"],
      trim: true,
      maxlength: 100,
    },
    code: {
      type: String,
      required: [true, "Department code is required"],
      uppercase: true,
      trim: true,
      maxlength: 20,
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
    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    headOfDepartment: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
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

departmentSchema.index(
  { company: 1, branch: 1, code: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);
departmentSchema.index({ company: 1 });
departmentSchema.index({ company: 1, isDeleted: 1, createdAt: -1 });
departmentSchema.index({ company: 1, branch: 1, isDeleted: 1, createdAt: -1 });
departmentSchema.index({ company: 1, branch: 1, isDeleted: 1, isActive: 1 });

const Department = mongoose.model<IDepartment>("Department", departmentSchema);

export default Department;

