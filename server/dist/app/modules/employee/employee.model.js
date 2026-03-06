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
/* ============================= */
/*            SCHEMA             */
/* ============================= */
const employeeSchema = new mongoose_1.Schema({
    // Basic Info
    employeeId: {
        type: String,
        required: [true, "Employee ID is required"],
        trim: true,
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
    alternatePhone: {
        type: String,
        trim: true,
    },
    dateOfBirth: {
        type: Date,
    },
    gender: {
        type: String,
        enum: ["Male", "Female", "Other"],
        required: true,
    },
    maritalStatus: {
        type: String,
        enum: ["Single", "Married", "Divorced", "Widowed"],
    },
    bloodGroup: {
        type: String,
    },
    profileImage: {
        type: String,
    },
    // Company Info
    company: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Company",
        required: [true, "Company is required"],
    },
    branch: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Branch",
    },
    department: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Department",
    },
    designation: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Designation",
    },
    reportingManager: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Employee",
    },
    // Employment Info
    employmentType: {
        type: String,
        enum: ["Full-Time", "Part-Time", "Contract", "Intern", "Probation"],
        default: "Full-Time",
    },
    joiningDate: {
        type: Date,
        required: [true, "Joining date is required"],
    },
    confirmationDate: {
        type: Date,
    },
    resignationDate: {
        type: Date,
    },
    lastWorkingDate: {
        type: Date,
    },
    employmentStatus: {
        type: String,
        enum: ["Active", "Resigned", "Terminated", "On-Notice", "Absconding"],
        default: "Active",
    },
    // Salary Info
    basicSalary: {
        type: Number,
        required: [true, "Basic salary is required"],
        default: 0,
    },
    grossSalary: {
        type: Number,
        default: 0,
    },
    ctc: {
        type: Number,
        default: 0,
    },
    bankName: {
        type: String,
        trim: true,
    },
    accountNumber: {
        type: String,
        trim: true,
    },
    ifscCode: {
        type: String,
        trim: true,
    },
    panNumber: {
        type: String,
        trim: true,
    },
    pfNumber: {
        type: String,
        trim: true,
    },
    esiNumber: {
        type: String,
        trim: true,
    },
    uanNumber: {
        type: String,
        trim: true,
    },
    // Address
    currentAddress: {
        street: String,
        city: String,
        state: String,
        country: { type: String, default: "India" },
        pincode: String,
    },
    permanentAddress: {
        street: String,
        city: String,
        state: String,
        country: { type: String, default: "India" },
        pincode: String,
    },
    // Emergency Contact
    emergencyContact: {
        name: String,
        relationship: String,
        phone: String,
    },
    // Documents
    documents: {
        aadharNumber: String,
        passportNumber: String,
        drivingLicense: String,
        voterId: String,
    },
    // Linked User Account
    user: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
    },
    // Work Schedule
    workShift: {
        type: String,
        default: "General",
    },
    weekOff: {
        type: [String],
        default: ["Sunday"],
    },
    // Attendance Settings
    allowMobileAttendance: {
        type: Boolean,
        default: true,
    },
    geofenceEnabled: {
        type: Boolean,
        default: false,
    },
    geofenceRadius: {
        type: Number,
        default: 100,
    },
    // Leave Balance
    leaveBalance: {
        casual: { type: Number, default: 12 },
        sick: { type: Number, default: 12 },
        earned: { type: Number, default: 15 },
        unpaid: { type: Number, default: 0 },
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
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
}, {
    timestamps: true,
});
/* ============================= */
/*           INDEXES             */
/* ============================= */
employeeSchema.index({ company: 1, employeeId: 1 }, { unique: true });
employeeSchema.index({ company: 1 });
employeeSchema.index({ email: 1 });
employeeSchema.index({ department: 1 });
employeeSchema.index({ branch: 1 });
employeeSchema.index({ employmentStatus: 1 });
/* ============================= */
/*         VIRTUAL FIELDS        */
/* ============================= */
employeeSchema.virtual("fullName").get(function () {
    return `${this.firstName} ${this.lastName}`;
});
employeeSchema.set("toJSON", { virtuals: true });
employeeSchema.set("toObject", { virtuals: true });
const Employee = mongoose_1.default.model("Employee", employeeSchema);
exports.default = Employee;
