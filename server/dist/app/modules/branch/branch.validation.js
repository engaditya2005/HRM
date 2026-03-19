"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BranchValidations = exports.toggleBranchStatusValidationSchema = exports.updateBranchValidationSchema = exports.createBranchValidationSchema = void 0;
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
/* =============================
      CREATE BRANCH VALIDATION
   ============================= */
exports.createBranchValidationSchema = zod_1.z.object({
    body: zod_1.z.object({
        name: zod_1.z
            .string({ message: "Branch name is required" })
            .min(2, { message: "Name must be at least 2 characters" })
            .max(100, { message: "Name must be less than 100 characters" })
            .trim(),
        code: zod_1.z
            .string({ message: "Branch code is required" })
            .min(2, { message: "Code must be at least 2 characters" })
            .max(20, { message: "Code must be less than 20 characters" })
            .trim(),
        company: zod_1.z
            .string()
            .refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid company ID",
        })
            .optional(),
        email: zod_1.z.string({ message: "Branch Admin Email is required" }).email({ message: "Invalid format for Branch Admin Email" }),
        phone: zod_1.z.string().optional(),
        address: zod_1.z.string().max(500).optional(),
        latitude: zod_1.z.number().optional(),
        longitude: zod_1.z.number().optional(),
        radius: zod_1.z.number().optional(),
        city: zod_1.z.string().optional(),
        state: zod_1.z.string().optional(),
        country: zod_1.z.string().optional(),
        pincode: zod_1.z.string().optional(),
        isHeadOffice: zod_1.z.boolean().optional(),
        adminName: zod_1.z.string().min(2, "Admin name must be at least 2 characters").max(100).optional(),
        adminPassword: zod_1.z.string().min(6, "Password must be at least 6 characters").max(100).optional(),
    }),
});
/* =============================
      UPDATE BRANCH VALIDATION
   ============================= */
exports.updateBranchValidationSchema = zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z
            .string()
            .refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid branch ID",
        }),
    }),
    body: zod_1.z.object({
        name: zod_1.z.string().min(2).max(100).optional(),
        code: zod_1.z.string().min(2).max(20).optional(),
        email: zod_1.z.string().email().optional(),
        phone: zod_1.z.string().optional(),
        address: zod_1.z.string().max(500).optional(),
        latitude: zod_1.z.number().optional(),
        longitude: zod_1.z.number().optional(),
        radius: zod_1.z.number().optional(),
        city: zod_1.z.string().optional(),
        state: zod_1.z.string().optional(),
        country: zod_1.z.string().optional(),
        pincode: zod_1.z.string().optional(),
        isHeadOffice: zod_1.z.boolean().optional(),
        isActive: zod_1.z.boolean().optional(),
    }),
});
/* =============================
      TOGGLE STATUS VALIDATION
   ============================= */
exports.toggleBranchStatusValidationSchema = zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z
            .string()
            .refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid branch ID",
        }),
    }),
    body: zod_1.z.object({
        isActive: zod_1.z.boolean({ message: "isActive is required" }),
    }),
});
exports.BranchValidations = {
    createBranchValidationSchema: exports.createBranchValidationSchema,
    updateBranchValidationSchema: exports.updateBranchValidationSchema,
    toggleBranchStatusValidationSchema: exports.toggleBranchStatusValidationSchema,
};
