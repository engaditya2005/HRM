"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TenantValidations = exports.toggleStatusValidationSchema = exports.updateTenantValidationSchema = exports.createTenantValidationSchema = void 0;
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
exports.createTenantValidationSchema = zod_1.z.object({
    body: zod_1.z.object({
        name: zod_1.z
            .string({ message: "Tenant name is required" })
            .min(2, { message: "Name must be at least 2 characters" })
            .max(100, { message: "Name must be less than 100 characters" })
            .trim(),
        code: zod_1.z.preprocess((val) => {
            if (typeof val !== "string")
                return val;
            const trimmed = val.trim();
            return trimmed === "" ? undefined : trimmed;
        }, zod_1.z.string().min(2).max(20).optional()),
        phone: zod_1.z.string().optional(),
        address: zod_1.z.string().max(500).optional(),
        latitude: zod_1.z.number().optional(),
        longitude: zod_1.z.number().optional(),
        radius: zod_1.z.number().min(1).optional(),
        city: zod_1.z.string().optional(),
        state: zod_1.z.string().optional(),
        country: zod_1.z.string().optional(),
        pincode: zod_1.z.string().optional(),
        logo: zod_1.z.string().optional(),
        website: zod_1.z.string().optional(),
        gstNumber: zod_1.z.string().optional(),
        panNumber: zod_1.z.string().optional(),
        registrationNumber: zod_1.z.string().optional(),
        establishedDate: zod_1.z.string().optional(),
        adminName: zod_1.z.string().min(2).max(50).trim(),
        adminRole: zod_1.z.string().refine((val) => val === "ADMIN", {
            message: "Admin role must be ADMIN",
        }),
        adminEmail: zod_1.z.string().email().trim(),
        adminPassword: zod_1.z.string().min(6).max(100),
    }),
});
exports.updateTenantValidationSchema = zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid tenant ID",
        }),
    }),
    body: zod_1.z.object({
        name: zod_1.z.string().min(2).max(100).optional(),
        code: zod_1.z.preprocess((val) => {
            if (typeof val !== "string")
                return val;
            const trimmed = val.trim();
            return trimmed === "" ? undefined : trimmed;
        }, zod_1.z.string().min(2).max(20).optional()),
        email: zod_1.z.string().email().optional(),
        phone: zod_1.z.string().optional(),
        address: zod_1.z.string().max(500).optional(),
        latitude: zod_1.z.number().optional(),
        longitude: zod_1.z.number().optional(),
        radius: zod_1.z.number().min(1).optional(),
        city: zod_1.z.string().optional(),
        state: zod_1.z.string().optional(),
        country: zod_1.z.string().optional(),
        pincode: zod_1.z.string().optional(),
        logo: zod_1.z.string().optional(),
        website: zod_1.z.string().optional(),
        gstNumber: zod_1.z.string().optional(),
        panNumber: zod_1.z.string().optional(),
        registrationNumber: zod_1.z.string().optional(),
        establishedDate: zod_1.z.string().optional(),
        isActive: zod_1.z.boolean().optional(),
        adminName: zod_1.z.string().min(2).max(50).trim().optional(),
        adminRole: zod_1.z.string().refine((val) => val === "ADMIN", {
            message: "Admin role must be ADMIN",
        }).optional(),
        adminEmail: zod_1.z.string().email().trim().optional(),
        adminPassword: zod_1.z.string().min(6).max(100).optional(),
    }),
});
exports.toggleStatusValidationSchema = zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid tenant ID",
        }),
    }),
    body: zod_1.z.object({
        isActive: zod_1.z.boolean({ message: "isActive is required" }),
    }),
});
exports.TenantValidations = {
    createTenantValidationSchema: exports.createTenantValidationSchema,
    updateTenantValidationSchema: exports.updateTenantValidationSchema,
    toggleStatusValidationSchema: exports.toggleStatusValidationSchema,
    updateTenantSelfValidationSchema: zod_1.z.object({
        body: zod_1.z.object({
            address: zod_1.z.string().max(500).optional(),
            latitude: zod_1.z.number().optional(),
            longitude: zod_1.z.number().optional(),
            radius: zod_1.z.number().min(1).optional(),
        }),
    }),
};
