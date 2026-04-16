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
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.Tenant = void 0;
const mongoose_1 = __importStar(require("mongoose"));
/* ============================= */
/*          SCHEMA               */
/* ============================= */
const companySchema = new mongoose_1.Schema({
    name: {
        type: String,
        required: [true, "Company name is required"],
        trim: true,
        maxlength: 100,
    },
    code: {
        type: String,
        required: [true, "Company code is required"],
        unique: true,
        uppercase: true,
        trim: true,
        maxlength: 20,
    },
    email: {
        type: String,
        required: [true, "Company email is required"],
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
    },
    longitude: {
        type: Number,
    },
    radius: {
        type: Number,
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
    logo: {
        type: String,
    },
    website: {
        type: String,
        trim: true,
    },
    gstNumber: {
        type: String,
        trim: true,
    },
    panNumber: {
        type: String,
        trim: true,
    },
    registrationNumber: {
        type: String,
        trim: true,
    },
    establishedDate: {
        type: Date,
    },
    employeeCount: {
        type: Number,
        default: 0,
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
companySchema.index({ email: 1 });
companySchema.index({ isActive: 1 });
companySchema.index({ isDeleted: 1 });
const Company = mongoose_1.default.model("Company", companySchema);
exports.Tenant = (_a = mongoose_1.default.models.Tenant) !== null && _a !== void 0 ? _a : mongoose_1.default.model("Tenant", companySchema, "companies");
exports.default = Company;
