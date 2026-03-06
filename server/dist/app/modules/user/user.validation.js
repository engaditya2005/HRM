"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserValidationsHRM = void 0;
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
const VALID_ROLES = ['SUPER_ADMIN', 'ADMIN', 'BRANCH_ADMIN', 'JUNIOR_ADMIN', 'HR', 'MANAGER', 'EMPLOYEE'];
/* =============================
      CREATE USER (SUPER_ADMIN)
   ============================= */
const createUserValidationSchema = zod_1.z.object({
    body: zod_1.z.object({
        name: zod_1.z
            .string({ message: 'Name is required' })
            .min(2, { message: 'Name must be at least 2 characters' })
            .max(50, { message: 'Name must be less than 50 characters' })
            .trim(),
        email: zod_1.z
            .string({ message: 'Email is required' })
            .email({ message: 'Invalid email address' })
            .trim(),
        password: zod_1.z
            .string({ message: 'Password is required' })
            .min(6, { message: 'Password must be at least 6 characters' })
            .max(100, { message: 'Password must be less than 100 characters' }),
        role: zod_1.z
            .string({ message: 'Role is required' })
            .refine((val) => VALID_ROLES.includes(val), {
            message: `Role must be one of: ${VALID_ROLES.join(', ')}`,
        }),
        company: zod_1.z
            .string()
            .optional()
            .refine((val) => !val || mongoose_1.default.Types.ObjectId.isValid(val), {
            message: 'Company ID is invalid',
        }),
        branch: zod_1.z
            .string()
            .optional()
            .refine((val) => !val || mongoose_1.default.Types.ObjectId.isValid(val), {
            message: 'Branch ID is invalid',
        }),
        phone: zod_1.z
            .string()
            .regex(/^[\d\s\-\+\(\)]{7,}$/, { message: 'Phone format is invalid' })
            .optional(),
        isActive: zod_1.z.boolean().optional(),
        employee: zod_1.z
            .string()
            .optional()
            .refine((val) => !val || mongoose_1.default.Types.ObjectId.isValid(val), {
            message: 'Employee ID is invalid',
        }),
    }),
});
/* =============================
      CREATE EMPLOYEE
   ============================= */
const createEmployeeValidationSchema = zod_1.z.object({
    body: zod_1.z.object({
        name: zod_1.z
            .string({ message: 'Name is required' })
            .min(2, { message: 'Name must be at least 2 characters' })
            .max(50, { message: 'Name must be less than 50 characters' })
            .trim(),
        email: zod_1.z
            .string({ message: 'Email is required' })
            .email({ message: 'Invalid email address' })
            .trim(),
        phone: zod_1.z
            .string({ message: 'Phone is required' })
            .regex(/^[\d\s\-\+\(\)]{7,}$/, { message: 'Phone format is invalid' }),
        password: zod_1.z
            .string({ message: 'Password is required' })
            .min(6, { message: 'Password must be at least 6 characters' })
            .max(100, { message: 'Password must be less than 100 characters' }),
        role: zod_1.z
            .string({ message: 'Role is required' })
            .refine((val) => VALID_ROLES.includes(val), {
            message: `Role must be one of: ${VALID_ROLES.join(', ')}`,
        }),
        company: zod_1.z
            .string({ message: 'Company ID is required' })
            .refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), { message: 'Company ID is invalid' }),
        branch: zod_1.z
            .string({ message: 'Branch ID is required' })
            .refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), { message: 'Branch ID is invalid' }),
        department: zod_1.z.string().max(50).optional(),
        designation: zod_1.z.string().max(50).optional(),
        joiningDate: zod_1.z.string().optional(),
        isActive: zod_1.z.boolean().optional(),
    }),
});
/* =============================
      UPDATE USER PROFILE
   ============================= */
const updateUserProfileValidationSchema = zod_1.z.object({
    body: zod_1.z.object({
        name: zod_1.z.string().max(50).optional(),
        email: zod_1.z.string().email({ message: 'Invalid email' }).optional(),
        phone: zod_1.z.string().regex(/^[\d\s\-\+\(\)]{7,}$/).optional(),
        image: zod_1.z.string().optional(),
        company: zod_1.z.string().optional().refine((val) => !val || mongoose_1.default.Types.ObjectId.isValid(val), {
            message: 'Company ID is invalid',
        }),
        branch: zod_1.z.string().optional().refine((val) => !val || mongoose_1.default.Types.ObjectId.isValid(val), {
            message: 'Branch ID is invalid',
        }),
        department: zod_1.z.string().max(50).optional(),
        designation: zod_1.z.string().max(50).optional(),
        joiningDate: zod_1.z.string().optional(),
        isActive: zod_1.z.boolean().optional(),
    }),
});
/* =============================
      UPDATE EMPLOYEE
   ============================= */
const updateEmployeeValidationSchema = zod_1.z.object({
    body: zod_1.z.object({
        _id: zod_1.z
            .string({ message: 'Employee ID is required' })
            .refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), { message: 'Employee ID is invalid' }),
        name: zod_1.z.string().max(50).optional(),
        email: zod_1.z.string().email({ message: 'Invalid email' }).optional(),
        phone: zod_1.z.string().regex(/^[\d\s\-\+\(\)]{7,}$/).optional(),
        password: zod_1.z.string().min(6).max(100).optional(),
        role: zod_1.z
            .string()
            .optional()
            .refine((val) => !val || VALID_ROLES.includes(val), {
            message: `Role must be one of: ${VALID_ROLES.join(', ')}`,
        }),
        company: zod_1.z.string().optional().refine((val) => !val || mongoose_1.default.Types.ObjectId.isValid(val), {
            message: 'Company ID is invalid',
        }),
        branch: zod_1.z.string().optional().refine((val) => !val || mongoose_1.default.Types.ObjectId.isValid(val), {
            message: 'Branch ID is invalid',
        }),
        department: zod_1.z.string().max(50).optional(),
        designation: zod_1.z.string().max(50).optional(),
        joiningDate: zod_1.z.string().optional(),
        isActive: zod_1.z.boolean().optional(),
    }),
});
/* =============================
      CHANGE PASSWORD
   ============================= */
const updatePasswordValidationSchema = zod_1.z.object({
    body: zod_1.z.object({
        _id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), { message: 'User ID is invalid' }),
        password: zod_1.z.string().min(6).max(100),
        confirmPassword: zod_1.z.string().min(6).max(100),
    }).refine((data) => data.password === data.confirmPassword, { message: "Passwords don't match" }),
});
/* =============================
      PAGINATION / LIST FETCH
   ============================= */
const paginationValidationSchema = zod_1.z.object({
    query: zod_1.z.object({
        page: zod_1.z.string().optional(),
        limit: zod_1.z.string().optional(),
        role: zod_1.z.string().optional().refine((val) => !val || VALID_ROLES.includes(val), {
            message: `Role must be one of: ${VALID_ROLES.join(', ')}`,
        }),
        isActive: zod_1.z.string().optional(),
        company: zod_1.z.string().optional().refine((val) => !val || mongoose_1.default.Types.ObjectId.isValid(val), {
            message: 'Company ID is invalid',
        }),
        branch: zod_1.z.string().optional().refine((val) => !val || mongoose_1.default.Types.ObjectId.isValid(val), {
            message: 'Branch ID is invalid',
        }),
        search: zod_1.z.string().optional(),
    }),
});
exports.UserValidationsHRM = {
    createUserValidationSchema,
    createEmployeeValidationSchema,
    updateUserProfileValidationSchema,
    updateEmployeeValidationSchema,
    updatePasswordValidationSchema,
    paginationValidationSchema,
};
