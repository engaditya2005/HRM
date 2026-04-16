"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.toggleTenantStatusSchema = exports.updateTenantSelfSchema = exports.updateTenantSchema = exports.createTenantSchema = exports.listTenantsQuerySchema = exports.tenantParamsSchema = void 0;
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
exports.tenantParamsSchema = zod_1.z.object({
    id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
        message: "Invalid tenant ID",
    }),
});
exports.listTenantsQuerySchema = zod_1.z.object({
    page: zod_1.z.coerce.number().int().min(1).optional(),
    limit: zod_1.z.coerce.number().int().min(1).max(100).optional(),
    search: zod_1.z.string().trim().optional(),
    isActive: zod_1.z
        .union([zod_1.z.literal("true"), zod_1.z.literal("false")])
        .optional(),
});
exports.createTenantSchema = zod_1.z.object({
    name: zod_1.z.string().min(2).max(100).trim(),
    code: zod_1.z
        .string()
        .min(2)
        .max(20)
        .trim()
        .optional()
        .or(zod_1.z.literal("")),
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
    adminRole: zod_1.z.literal("ADMIN"),
    adminEmail: zod_1.z.string().email().trim(),
    adminPassword: zod_1.z.string().min(6).max(100),
});
exports.updateTenantSchema = zod_1.z.object({
    name: zod_1.z.string().min(2).max(100).optional(),
    code: zod_1.z
        .string()
        .min(2)
        .max(20)
        .trim()
        .optional()
        .or(zod_1.z.literal("")),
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
    adminRole: zod_1.z.literal("ADMIN").optional(),
    adminEmail: zod_1.z.string().email().trim().optional(),
    adminPassword: zod_1.z.string().min(6).max(100).optional(),
});
exports.updateTenantSelfSchema = zod_1.z.object({
    address: zod_1.z.string().max(500).optional(),
    latitude: zod_1.z.number().optional(),
    longitude: zod_1.z.number().optional(),
    radius: zod_1.z.number().min(1).optional(),
});
exports.toggleTenantStatusSchema = zod_1.z.object({
    isActive: zod_1.z.boolean(),
});
