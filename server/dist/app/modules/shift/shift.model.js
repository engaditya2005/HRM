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
const shiftSchema = new mongoose_1.Schema({
    company: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Tenant",
        required: [true, "Company is required"],
    },
    branch: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Branch",
    },
    name: {
        type: String,
        required: [true, "Shift name is required"],
        trim: true,
        maxlength: 80,
    },
    code: {
        type: String,
        required: [true, "Shift code is required"],
        trim: true,
        uppercase: true,
        maxlength: 20,
    },
    description: {
        type: String,
        trim: true,
        maxlength: 250,
    },
    startTime: {
        type: String,
    },
    endTime: {
        type: String,
    },
    gracePeriodMinutes: {
        type: Number,
        default: 10,
        min: 0,
        max: 180,
    },
    breakDurationMinutes: {
        type: Number,
        default: 60,
        min: 0,
        max: 480,
    },
    weeklyOff: {
        type: [String],
        enum: [
            "Sunday",
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
        ],
        default: ["Sunday"],
    },
    isNightShift: {
        type: Boolean,
        default: false,
    },
    isDefault: {
        type: Boolean,
        default: false,
    },
    isActive: {
        type: Boolean,
        default: true,
    },
    isDeleted: {
        type: Boolean,
        default: false,
    },
    allowMultiPunch: {
        type: Boolean,
        default: false,
    },
    type: {
        type: String,
        enum: ['Regular', 'Break'],
        default: 'Regular',
    },
    slots: [
        {
            startTime: String,
            endTime: String,
        },
    ],
    earlyCheckInAllowed: {
        type: Number,
        default: 0,
    },
    lateCheckOutAllowed: {
        type: Number,
        default: 0,
    },
    createdBy: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
}, {
    timestamps: true,
});
shiftSchema.index({ company: 1, branch: 1, name: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });
shiftSchema.index({ company: 1, branch: 1, code: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });
shiftSchema.index({ company: 1, branch: 1, isActive: 1 });
const Shift = mongoose_1.default.model("Shift", shiftSchema);
exports.default = Shift;
