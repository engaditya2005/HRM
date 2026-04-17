"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importStar(require("mongoose"));
const base_model_1 = require("../../../shared/base.model");
const salarySubSchema = new mongoose_1.Schema({
    basic: { type: Number, required: true, min: 0 },
    hra: { type: Number, default: 0, min: 0 },
    conveyance: { type: Number, default: 0, min: 0 },
    medical: { type: Number, default: 0, min: 0 },
    special: { type: Number, default: 0, min: 0 },
    gross: { type: Number, required: true, min: 0 },
}, { _id: false });
const bankDetailsSubSchema = new mongoose_1.Schema({
    bankName: { type: String, trim: true },
    accountNumber: { type: String, trim: true },
    ifscCode: { type: String, uppercase: true, trim: true },
    panNumber: { type: String, uppercase: true, trim: true },
}, { _id: false });
const addressSubSchema = new mongoose_1.Schema({
    street: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    zipCode: { type: String, trim: true },
    country: { type: String, trim: true, default: "India" },
}, { _id: false });
const employeeSchema = new mongoose_1.Schema({
    ...base_model_1.baseTenantSchemaFields,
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
        required: [true, "Last name is required"],
        trim: true,
        maxlength: 50,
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
        enum: ["male", "female", "other"],
    },
    avatar: { type: String, trim: true },
    department: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Department",
        required: [true, "Department is required"],
        index: true,
    },
    designation: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Designation",
        required: [true, "Designation is required"],
        index: true,
    },
    shift: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Shift",
    },
    workShift: {
        type: mongoose_1.Schema.Types.Mixed,
        default: null,
    },
    reportingManager: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Employee",
    },
    geofenceEnabled: {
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
    salary: {
        type: salarySubSchema,
        required: [true, "Salary details are required"],
    },
    basicSalary: {
        type: Number,
        default: 0,
        min: 0,
    },
    bankDetails: { type: bankDetailsSubSchema },
    bankName: { type: String, trim: true },
    accountNumber: { type: String, trim: true },
    ifscCode: { type: String, uppercase: true, trim: true },
    panNumber: { type: String, uppercase: true, trim: true },
    leaveBalance: {
        type: mongoose_1.Schema.Types.Mixed,
        default: {},
    },
    address: { type: addressSubSchema },
    user: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
    },
}, base_model_1.baseTenantSchemaOptions);
employeeSchema.index({ company: 1, employeeId: 1 }, { unique: true });
employeeSchema.index({ company: 1, email: 1 }, { unique: true });
employeeSchema.index({
    company: 1,
    branch: 1,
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
employeeSchema.virtual("fullName").get(function () {
    return `${this.firstName} ${this.lastName}`;
});
employeeSchema.pre("save", function () {
    var _a;
    if (this.isModified("dateOfJoining") && !this.joiningDate) {
        this.joiningDate = this.dateOfJoining;
    }
    if (this.isModified("joiningDate") && !this.dateOfJoining) {
        this.dateOfJoining = this.joiningDate;
    }
    if (this.isModified("salary") && ((_a = this.salary) === null || _a === void 0 ? void 0 : _a.basic)) {
        this.basicSalary = this.salary.basic;
    }
    if (this.isModified("basicSalary") && this.salary) {
        this.salary.basic = this.basicSalary;
    }
    if (this.isModified("bankDetails") && this.bankDetails) {
        this.bankName = this.bankDetails.bankName;
        this.accountNumber = this.bankDetails.accountNumber;
    }
    if (this.isModified("bankName") || this.isModified("accountNumber")) {
        if (!this.bankDetails) {
            this.bankDetails = {};
        }
        if (this.bankName)
            this.bankDetails.bankName = this.bankName;
        if (this.accountNumber)
            this.bankDetails.accountNumber = this.accountNumber;
    }
});
(0, base_model_1.applySoftDeleteMiddleware)(employeeSchema);
employeeSchema.statics.findByTenant = function (tenantId) {
    return this.find({ company: tenantId, isActive: true, isDeleted: false });
};
const Employee = mongoose_1.default.model("Employee", employeeSchema);
exports.default = Employee;
