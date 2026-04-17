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
const branchSchema = new mongoose_1.Schema({
    name: {
        type: String,
        required: [true, "Branch name is required"],
        trim: true,
        maxlength: 100,
    },
    code: {
        type: String,
        required: [true, "Branch code is required"],
        uppercase: true,
        trim: true,
        maxlength: 20,
    },
    company: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Tenant",
        required: [true, "Tenant is required"],
    },
    email: {
        type: String,
        lowercase: true,
        trim: true,
    },
    phone: {
        type: String,
        trim: true,
    },
    address: {
        type: String,
        trim: true,
        maxlength: 500,
    },
    latitude: {
        type: Number,
        required: [true, "Latitude is required"],
    },
    longitude: {
        type: Number,
        required: [true, "Longitude is required"],
    },
    radius: {
        type: Number,
        required: [true, "Radius is required"],
        default: 10
    },
    adminRole: {
        type: String,
        enum: ["JUNIOR_ADMIN", "HR"],
        default: "JUNIOR_ADMIN",
    },
    city: {
        type: String,
        trim: true,
    },
    state: {
        type: String,
        trim: true,
    },
    country: {
        type: String,
        trim: true,
        default: "India",
    },
    pincode: {
        type: String,
        trim: true,
    },
    isHeadOffice: {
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
// Unique code per company
branchSchema.index({ company: 1, code: 1 }, { unique: true });
branchSchema.index({ company: 1 });
branchSchema.index({ isActive: 1 });
branchSchema.index({ company: 1, isDeleted: 1, createdAt: -1 });
branchSchema.index({ company: 1, isDeleted: 1, isActive: 1 });
const Branch = mongoose_1.default.model("Branch", branchSchema);
exports.default = Branch;
