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
/*           SCHEMA              */
/* ============================= */
const attendancePunchSchema = new mongoose_1.Schema({
    employee: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Employee",
        required: true,
    },
    company: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Company",
        required: true,
    },
    branch: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Branch",
    },
    date: {
        type: Date,
        required: true,
    },
    timestamp: {
        type: Date,
        required: true,
    },
    type: {
        type: String,
        enum: ["IN", "OUT"],
        required: true,
    },
    punchIndex: {
        type: Number,
        required: true,
        min: 0,
    },
    location: {
        latitude: Number,
        longitude: Number,
        address: String,
    },
    method: {
        type: String,
        enum: ["Web", "Mobile", "Biometric", "Manual"],
        default: "Web",
    },
    isManual: {
        type: Boolean,
        default: false,
    },
    manualReason: {
        type: String,
        trim: true,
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
// Fast lookup: all punches of an employee on a date
attendancePunchSchema.index({ employee: 1, date: 1 });
// Ensure no duplicate punch index per employee per day
attendancePunchSchema.index({ employee: 1, date: 1, punchIndex: 1 }, { unique: true });
attendancePunchSchema.index({ company: 1, date: 1 });
const AttendancePunch = mongoose_1.default.model("AttendancePunch", attendancePunchSchema);
exports.default = AttendancePunch;
