"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthValidations = exports.changePasswordValidationSchema = exports.refreshTokenValidationSchema = exports.loginValidationSchema = exports.registerValidationSchema = void 0;
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
/* =============================
        REGISTER VALIDATION
   ============================= */
exports.registerValidationSchema = zod_1.z.object({
    body: zod_1.z.object({
        name: zod_1.z
            .string({ message: "Name is required" })
            .min(2, { message: "Name must be at least 2 characters" })
            .max(50, { message: "Name must be less than 50 characters" })
            .trim(),
        email: zod_1.z
            .string({ message: "Email is required" })
            .email({ message: "Invalid email address" })
            .trim(),
        password: zod_1.z
            .string({ message: "Password is required" })
            .min(6, { message: "Password must be at least 6 characters" })
            .max(100, { message: "Password must be less than 100 characters" }),
        phone: zod_1.z
            .string()
            .optional()
            .nullable(),
        role: zod_1.z
            .enum(["ADMIN", "JUNIOR_ADMIN", "EMPLOYEE"])
            .optional()
            .nullable()
            .default("EMPLOYEE"),
        company: zod_1.z
            .string()
            .refine((val) => !val || mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid company ID",
        })
            .optional()
            .nullable(),
    }),
});
/* =============================
        LOGIN VALIDATION
   ============================= */
exports.loginValidationSchema = zod_1.z.object({
    body: zod_1.z.object({
        email: zod_1.z
            .string({ message: "Email is required" })
            .email({ message: "Invalid email address" }),
        password: zod_1.z
            .string({ message: "Password is required" })
            .min(6, { message: "Password must be at least 6 characters" }),
    }),
});
/* =============================
       REFRESH TOKEN VALIDATION
   ============================= */
// refreshToken comes from httpOnly cookie; body field is optional fallback
exports.refreshTokenValidationSchema = zod_1.z.object({
    body: zod_1.z.object({
        refreshToken: zod_1.z.string().optional(),
    }),
});
/* =============================
       CHANGE PASSWORD VALIDATION
   ============================= */
exports.changePasswordValidationSchema = zod_1.z.object({
    body: zod_1.z.object({
        oldPassword: zod_1.z
            .string({ message: "Current password is required" })
            .min(6, { message: "Password must be at least 6 characters" }),
        newPassword: zod_1.z
            .string({ message: "New password is required" })
            .min(6, { message: "Password must be at least 6 characters" }),
        confirmPassword: zod_1.z
            .string({ message: "Confirm password is required" })
            .min(6, { message: "Password must be at least 6 characters" }),
    }).refine((data) => data.newPassword === data.confirmPassword, {
        message: "Passwords don't match",
        path: ["confirmPassword"],
    }),
});
exports.AuthValidations = {
    registerValidationSchema: exports.registerValidationSchema,
    loginValidationSchema: exports.loginValidationSchema,
    refreshTokenValidationSchema: exports.refreshTokenValidationSchema,
    changePasswordValidationSchema: exports.changePasswordValidationSchema,
};
