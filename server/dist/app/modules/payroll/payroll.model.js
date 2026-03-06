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
const payrollSchema = new mongoose_1.Schema({
    employee: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Employee",
        required: [true, "Employee is required"],
    },
    company: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Company",
        required: [true, "Company is required"],
    },
    branch: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Branch",
    },
    // Period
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
    payPeriodStart: {
        type: Date,
        required: true,
    },
    payPeriodEnd: {
        type: Date,
        required: true,
    },
    // Earnings
    basicSalary: { type: Number, default: 0 },
    hra: { type: Number, default: 0 },
    da: { type: Number, default: 0 },
    conveyanceAllowance: { type: Number, default: 0 },
    medicalAllowance: { type: Number, default: 0 },
    specialAllowance: { type: Number, default: 0 },
    otherAllowances: { type: Number, default: 0 },
    overtime: { type: Number, default: 0 },
    bonus: { type: Number, default: 0 },
    incentive: { type: Number, default: 0 },
    grossEarnings: { type: Number, default: 0 },
    // Deductions
    pf: { type: Number, default: 0 },
    esi: { type: Number, default: 0 },
    professionalTax: { type: Number, default: 0 },
    tds: { type: Number, default: 0 },
    loanDeduction: { type: Number, default: 0 },
    advanceDeduction: { type: Number, default: 0 },
    otherDeductions: { type: Number, default: 0 },
    totalDeductions: { type: Number, default: 0 },
    // Net Pay
    netSalary: { type: Number, default: 0 },
    // Attendance Summary
    totalWorkingDays: { type: Number, default: 0 },
    daysWorked: { type: Number, default: 0 },
    lop: { type: Number, default: 0 },
    paidLeaves: { type: Number, default: 0 },
    holidays: { type: Number, default: 0 },
    // Payment Details
    paymentStatus: {
        type: String,
        enum: ["Pending", "Processing", "Paid", "Failed"],
        default: "Pending",
    },
    paymentMethod: {
        type: String,
        enum: ["Bank Transfer", "Cash", "Cheque"],
    },
    paymentDate: Date,
    transactionId: String,
    bankName: String,
    accountNumber: String,
    // Slip
    slipGenerated: { type: Boolean, default: false },
    slipUrl: String,
    notes: String,
    generatedBy: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
    approvedBy: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
    },
    approvedAt: Date,
}, {
    timestamps: true,
});
/* ============================= */
/*           INDEXES             */
/* ============================= */
// Unique payroll per employee per month
payrollSchema.index({ employee: 1, month: 1, year: 1 }, { unique: true });
payrollSchema.index({ company: 1, month: 1, year: 1 });
payrollSchema.index({ paymentStatus: 1 });
const Payroll = mongoose_1.default.model("Payroll", payrollSchema);
exports.default = Payroll;
