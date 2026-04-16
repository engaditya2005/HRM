"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.switchUserSchema = exports.refreshTokenSchema = exports.registerSchema = exports.loginSchema = void 0;
const zod_1 = require("zod");
const roles_constant_1 = require("shared/constants/roles.constant");
exports.loginSchema = zod_1.z.object({
    email: zod_1.z.string().email("Invalid email address").toLowerCase().trim(),
    password: zod_1.z.string().min(1, "Password is required"),
});
exports.registerSchema = zod_1.z
    .object({
    name: zod_1.z.string().min(1).max(100).trim(),
    email: zod_1.z.string().email().toLowerCase().trim(),
    password: zod_1.z
        .string()
        .min(8, "Password must be at least 8 characters")
        .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, "Password must contain lowercase, uppercase, and number"),
    phone: zod_1.z.string().optional(),
    role: zod_1.z.nativeEnum(roles_constant_1.USER_ROLES).default("EMPLOYEE"),
    companyName: zod_1.z.string().min(1).max(200).optional(),
    company: zod_1.z.string().regex(/^[a-f\d]{24}$/i).optional(),
    branch: zod_1.z.string().regex(/^[a-f\d]{24}$/i).optional(),
})
    .refine((data) => {
    if (data.role === "ADMIN" && !data.companyName) {
        return false;
    }
    return true;
}, { message: "Company name is required for admin registration", path: ["companyName"] });
exports.refreshTokenSchema = zod_1.z.object({
    refreshToken: zod_1.z.string().min(1, "Refresh token is required"),
});
exports.switchUserSchema = zod_1.z.object({
    targetUserId: zod_1.z.string().regex(/^[a-f\d]{24}$/i, "Invalid user ID"),
});
