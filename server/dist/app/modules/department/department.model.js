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
const departmentSchema = new mongoose_1.Schema({
    name: {
        type: String,
        required: [true, "Department name is required"],
        trim: true,
        maxlength: 100,
    },
    code: {
        type: String,
        required: [true, "Department code is required"],
        uppercase: true,
        trim: true,
        maxlength: 20,
    },
    company: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Tenant",
        required: [true, "Tenant is required"],
    },
    branch: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Branch",
    },
    description: {
        type: String,
        trim: true,
        maxlength: 500,
    },
    headOfDepartment: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Employee",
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
departmentSchema.index({ company: 1, branch: 1, code: 1 }, { unique: true });
departmentSchema.index({ company: 1 });
departmentSchema.index({ company: 1, isDeleted: 1, createdAt: -1 });
departmentSchema.index({ company: 1, branch: 1, isDeleted: 1, createdAt: -1 });
departmentSchema.index({ company: 1, branch: 1, isDeleted: 1, isActive: 1 });
const Department = mongoose_1.default.model("Department", departmentSchema);
exports.default = Department;
