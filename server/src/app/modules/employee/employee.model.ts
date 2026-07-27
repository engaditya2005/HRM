import mongoose, { Schema } from "mongoose";
import { IEmployeeDocument, IEmployeeModel } from "./employee.types";
import {
  baseTenantSchemaFields,
  baseTenantSchemaOptions,
  applySoftDeleteMiddleware,
} from "../../../shared/base.model";

const salarySubSchema = new Schema(
  {
    basic: { type: Number, required: true, min: 0 },
    hra: { type: Number, default: 0, min: 0 },
    conveyance: { type: Number, default: 0, min: 0 },
    medical: { type: Number, default: 0, min: 0 },
    special: { type: Number, default: 0, min: 0 },
    gross: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const bankDetailsSubSchema = new Schema(
  {
    beneficiaryName: { type: String, trim: true },
    bankName: { type: String, trim: true },
    branchName: { type: String, trim: true },
    accountNumber: { type: String, trim: true },
    ifscCode: { type: String, uppercase: true, trim: true },
    panNumber: { type: String, uppercase: true, trim: true },
  },
  { _id: false }
);

const addressSubSchema = new Schema(
  {
    street: { type: String, trim: true },       // Address Line 1
    addressLine2: { type: String, trim: true }, // Address Line 2
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    zipCode: { type: String, trim: true },
    country: { type: String, trim: true, default: "India" },
  },
  { _id: false }
);

const employeeSchema = new Schema<IEmployeeDocument, IEmployeeModel>(
  {
    ...baseTenantSchemaFields,
    employeeId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    firstName: {
      type: String,
      required: [true, "First name is required"],
      trim: true,
      maxlength: 50,
    },
    lastName: {
      type: String,
      required: false,
      trim: true,
      maxlength: 50,
      default: "",
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: [true, "Phone is required"],
      trim: true,
    },
    dateOfBirth: { type: Date },
    gender: {
      type: String,
      enum: ["Male", "Female", "Others"],
    },
    avatar: { type: String, trim: true },
    department: {
      type: Schema.Types.ObjectId,
      ref: "Department",
      required: [true, "Department is required"],
      index: true,
    },
    designation: {
      type: Schema.Types.ObjectId,
      ref: "Designation",
      required: [true, "Designation is required"],
      index: true,
    },
    shift: {
      type: Schema.Types.ObjectId,
      ref: "Shift",
    },
    workShift: {
      type: Schema.Types.Mixed,
      default: null,
    },
    // Biometric machine enroll number (assigned in eSSL machine)
    biometricId: {
      type: String,
      trim: true,
      sparse: true,
      default: null,
    },
    // eSSL Machine serial number this employee is enrolled on
    biometricDeviceSN: {
      type: String,
      trim: true,
      default: null,
    },
    biometricEnrollmentStatus: {
      type: String,
      enum: ["NOT_ENROLLED", "PENDING", "ENROLLED", "FAILED"],
      default: "NOT_ENROLLED",
      index: true,
    },
    biometricEnrolledAt: {
      type: Date,
      default: null,
    },
    biometricEnrollmentSource: {
      type: String,
      enum: ["ADMIN_MAPPING", "DEVICE"],
      default: null,
    },
    biometricEnrollmentNotes: {
      type: String,
      trim: true,
      default: null,
    },
    reportingManager: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
    },
    geofenceEnabled: {
      type: Boolean,
      default: false,
    },
    webAttendanceEnabled: {
      type: Boolean,
      default: true,
    },
    biometricAttendanceEnabled: {
      type: Boolean,
      default: true,
    },
    isOfferAccepted: {
      type: Boolean,
      default: false,
    },
    joiningDate: {
      type: Date,
    },
    dateOfJoining: {
      type: Date,
      required: [true, "Date of joining is required"],
    },
    dateOfLeaving: { type: Date },
    employmentType: {
      type: String,
      enum: ["full-time", "part-time", "contract", "intern"],
      default: "full-time",
    },
    probationEndDate: { type: Date },
    probationPeriod: { type: String, default: null },

    salary: {
      type: salarySubSchema,
      required: [true, "Salary details are required"],
    },
    basicSalary: {
      type: Number,
      default: 0,
      min: 0,
    },
    ctc: {
      type: Number,
      default: 0,
      min: 0,
    },
    salaryType: {
      type: String,
      default: "Per Month",
    },
    salaryStructureId: {
      type: Schema.Types.ObjectId,
      ref: "SalaryStructure",
    },
    employerPF: {
      type: String,
      default: "12% Variable",
    },
    employerPFIncluded: {
      type: Boolean,
      default: true,
    },
    employerESI: {
      type: String,
      default: "3.25% Variable",
    },
    employerESIIncluded: {
      type: Boolean,
      default: true,
    },
    employerEDLI: {
      type: String,
      default: "None",
    },
    employerLWF: {
      type: String,
      default: "None",
    },
    employeePF: {
      type: String,
      default: "12% Variable",
    },
    employeeESI: {
      type: String,
      default: "0.75% Variable",
    },
    employeePT: {
      type: String,
      default: "None",
    },
    employeeLWF: {
      type: String,
      default: "None",
    },
    employeeTDS: {
      type: String,
      default: "None",
    },
    customDeductions: [
      {
        name: { type: String, required: true },
        calculation: { type: String, default: "Fixed Amount" },
        amount: { type: Number, default: 0 }
      }
    ],
    customEarnings: [
      {
        name: { type: String, required: true },
        amount: { type: Number, default: 0 }
      }
    ],
    salaryEffectiveDate: {
      type: String,
      default: "",
    },
    // PF & ESI Government Registration Numbers
    uanNumber: {
      type: String,
      trim: true,
      default: null,
      sparse: true, // allows multiple null but unique non-null values
    },
    esicNumber: {
      type: String,
      trim: true,
      default: null,
    },
    bankDetails: { type: bankDetailsSubSchema },
    beneficiaryName: { type: String, trim: true },
    bankName: { type: String, trim: true },
    branchName: { type: String, trim: true },
    accountNumber: { type: String, trim: true },
    ifscCode: { type: String, uppercase: true, trim: true },
    panNumber: { type: String, uppercase: true, trim: true },
    leaveBalance: {
      type: Schema.Types.Mixed,
      default: {},
    },
      address: { type: addressSubSchema },
    permanentAddress: { type: addressSubSchema },
    permanentAddressSameAsCurrent: { type: Boolean, default: false },
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    showOfferLetter: {
      type: Boolean,
      default: true,
    },
    showJoiningLetter: {
      type: Boolean,
      default: true,
    },
    customOfferLetterText: {
      type: String,
      default: "",
    },
    customJoiningLetterText: {
      type: String,
      default: "",
    },
  },
  baseTenantSchemaOptions
);

employeeSchema.index({ company: 1, employeeId: 1 }, { unique: true });

employeeSchema.index({ company: 1, email: 1 }, { unique: true });

employeeSchema.index({
  company: 1,
  branch: 1,
  biometricEnrollmentStatus: 1,
  department: 1,
  isActive: 1,
  isDeleted: 1,
});

employeeSchema.index({ company: 1, branch: 1, isActive: 1 });
employeeSchema.index({ company: 1, isDeleted: 1, isActive: 1, createdAt: -1 });
employeeSchema.index({
  company: 1,
  branch: 1,
  isDeleted: 1,
  isActive: 1,
  createdAt: -1,
});
employeeSchema.index({
  company: 1,
  department: 1,
  isDeleted: 1,
  isActive: 1,
  createdAt: -1,
});
employeeSchema.index({
  company: 1,
  designation: 1,
  isDeleted: 1,
  isActive: 1,
  createdAt: -1,
});
employeeSchema.index({
  company: 1,
  employmentType: 1,
  isDeleted: 1,
  isActive: 1,
  createdAt: -1,
});
employeeSchema.index({ company: 1, isDeleted: 1, employeeId: -1 });

employeeSchema.index({ user: 1 }, { sparse: true });

employeeSchema.virtual("fullName").get(function (this: IEmployeeDocument) {
  const f = (this.firstName || "").trim();
  const l = (this.lastName || "").trim();
  if (!l || l.toUpperCase() === "NA" || l.toUpperCase() === "N/A") {
    return f;
  }
  return `${f} ${l}`.trim();
});

employeeSchema.pre("save", function (this: IEmployeeDocument) {
  if (this.isModified("dateOfJoining") && !this.joiningDate) {
    this.joiningDate = this.dateOfJoining;
  }
  if (this.isModified("joiningDate") && !this.dateOfJoining) {
    this.dateOfJoining = this.joiningDate;
  }

  if (this.isModified("salary") && this.salary?.basic) {
    this.basicSalary = this.salary.basic;
  }
  if (this.isModified("basicSalary") && this.salary) {
    this.salary.basic = this.basicSalary;
  }

  if (this.isModified("bankDetails") && this.bankDetails) {
    this.beneficiaryName = this.bankDetails.beneficiaryName;
    this.bankName = this.bankDetails.bankName;
    this.branchName = this.bankDetails.branchName;
    this.accountNumber = this.bankDetails.accountNumber;
    this.ifscCode = this.bankDetails.ifscCode;
    this.panNumber = this.bankDetails.panNumber;
  }
  if (
    this.isModified("beneficiaryName") ||
    this.isModified("bankName") ||
    this.isModified("branchName") ||
    this.isModified("accountNumber") ||
    this.isModified("ifscCode") ||
    this.isModified("panNumber")
  ) {
    if (!this.bankDetails) {
      (this as any).bankDetails = {};
    }
    const bd = this.bankDetails!;
    if (this.beneficiaryName !== undefined) bd.beneficiaryName = this.beneficiaryName;
    if (this.bankName !== undefined) bd.bankName = this.bankName;
    if (this.branchName !== undefined) bd.branchName = this.branchName;
    if (this.accountNumber !== undefined) bd.accountNumber = this.accountNumber;
    if (this.ifscCode !== undefined) bd.ifscCode = this.ifscCode;
    if (this.panNumber !== undefined) bd.panNumber = this.panNumber;
  }
});

applySoftDeleteMiddleware(employeeSchema);

employeeSchema.statics.findByTenant = function (tenantId) {
  return this.find({ company: tenantId, isActive: true, isDeleted: false });
};

const Employee = mongoose.model<IEmployeeDocument, IEmployeeModel>(
  "Employee",
  employeeSchema
);
export default Employee;