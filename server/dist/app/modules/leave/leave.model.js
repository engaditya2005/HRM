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
const leaveSchema = new mongoose_1.Schema({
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
    // Dynamic leave type reference
    leaveType: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "LeaveType",
        required: [true, "Leave type is required"],
    },
    leaveTypeName: {
        type: String,
        trim: true,
    },
    startDate: {
        type: Date,
        required: [true, "Start date is required"],
    },
    endDate: {
        type: Date,
        required: [true, "End date is required"],
    },
    totalDays: {
        type: Number,
        required: true,
        min: 0.5,
    },
    isHalfDay: {
        type: Boolean,
        default: false,
    },
    halfDayType: {
        type: String,
        enum: ["First-Half", "Second-Half"],
    },
    reason: {
        type: String,
        required: [true, "Reason is required"],
        trim: true,
        maxlength: 1000,
    },
    attachments: [String],
    // Approval
    status: {
        type: String,
        enum: ["Pending", "Approved", "Rejected", "Cancelled"],
        default: "Pending",
    },
    approvedBy: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
    },
    approvedAt: Date,
    rejectionReason: String,
    approvalComment: String,
    // Cancellation
    cancelledBy: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
    },
    cancelledAt: Date,
    cancellationReason: String,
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
leaveSchema.index({ employee: 1, startDate: 1 });
leaveSchema.index({ company: 1, status: 1 });
leaveSchema.index({ status: 1 });
leaveSchema.index({ leaveType: 1 });
const Leave = mongoose_1.default.model("Leave", leaveSchema);
exports.default = Leave;
