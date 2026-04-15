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
const attendanceSchema = new mongoose_1.Schema({
    employee: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Employee",
        required: [true, "Employee is required"],
    },
    // Snapshot: store name at the time of record creation so it survives employee deletion
    employeeName: {
        type: String,
        trim: true,
    },
    employeeCode: {
        type: String,
        trim: true,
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
    department: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Department",
    },
    date: {
        type: Date,
        required: [true, "Date is required"],
    },
    // Check In
    checkIn: {
        type: Date,
    },
    checkInLocation: {
        latitude: Number,
        longitude: Number,
        address: String,
    },
    checkInImage: String,
    checkInDevice: String,
    checkInMethod: {
        type: String,
        enum: ["Mobile", "Biometric", "Web", "Manual"],
        default: "Mobile",
    },
    // Check Out
    checkOut: {
        type: Date,
    },
    checkOutLocation: {
        latitude: Number,
        longitude: Number,
        address: String,
    },
    checkOutImage: String,
    checkOutDevice: String,
    checkOutMethod: {
        type: String,
        enum: ["Mobile", "Biometric", "Web", "Manual"],
    },
    // Working Hours
    totalHours: {
        type: Number,
        default: 0,
    },
    overtimeHours: {
        type: Number,
        default: 0,
    },
    breakDuration: {
        type: Number,
        default: 0,
    },
    // Status
    status: {
        type: String,
        enum: ["Present", "Absent", "Half-Day", "Late", "On-Leave", "Holiday", "Week-Off", "MCO"],
        default: "Present",
    },
    isLate: {
        type: Boolean,
        default: false,
    },
    lateMinutes: {
        type: Number,
        default: 0,
    },
    isEarlyLeave: {
        type: Boolean,
        default: false,
    },
    earlyLeaveMinutes: {
        type: Number,
        default: 0,
    },
    // Regularization
    isRegularized: {
        type: Boolean,
        default: false,
    },
    regularizationReason: String,
    regularizedBy: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
    },
    regularizedAt: Date,
    // Notes
    notes: String,
    createdBy: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
        required: false,
    },
    // Multi-punch tracking
    punches: [
        {
            punchType: { type: String, enum: ["IN", "OUT"] },
            time: { type: Date, default: Date.now },
            location: {
                latitude: Number,
                longitude: Number,
                address: String,
            },
            method: String,
            note: String,
        },
    ],
}, {
    timestamps: true,
});
/* ============================= */
/*           INDEXES             */
/* ============================= */
// Unique attendance per employee per day
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });
attendanceSchema.index({ company: 1, date: 1 });
attendanceSchema.index({ employee: 1 });
attendanceSchema.index({ status: 1 });
const Attendance = mongoose_1.default.model("Attendance", attendanceSchema);
exports.default = Attendance;
