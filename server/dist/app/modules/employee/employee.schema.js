"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.employeeParamsSchema = exports.listEmployeesQuerySchema = exports.updateEmployeeSchema = exports.createEmployeeSchema = void 0;
const zod_1 = require("zod");
const objectId = zod_1.z.string().regex(/^[a-f\d]{24}$/i, "Invalid ObjectId");
const salarySchema = zod_1.z.object({
    basic: zod_1.z.number().min(0, "Basic salary must be non-negative"),
    hra: zod_1.z.number().min(0).default(0),
    conveyance: zod_1.z.number().min(0).default(0),
    medical: zod_1.z.number().min(0).default(0),
    special: zod_1.z.number().min(0).default(0),
});
const bankDetailsSchema = zod_1.z
    .object({
    bankName: zod_1.z.string().min(1).max(100),
    accountNumber: zod_1.z.string().min(5).max(30),
    ifscCode: zod_1.z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Invalid IFSC code"),
    panNumber: zod_1.z
        .string()
        .regex(/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, "Invalid PAN number"),
})
    .optional();
const addressSchema = zod_1.z
    .object({
    street: zod_1.z.string().min(1).max(255),
    city: zod_1.z.string().min(1).max(100),
    state: zod_1.z.string().min(1).max(100),
    zipCode: zod_1.z.string().min(4).max(10),
    country: zod_1.z.string().min(1).max(100).default("India"),
})
    .optional();
exports.createEmployeeSchema = zod_1.z.object({
    firstName: zod_1.z.string().min(1).max(50).trim(),
    lastName: zod_1.z.string().min(1).max(50).trim(),
    email: zod_1.z.string().email().toLowerCase().trim(),
    phone: zod_1.z
        .string()
        .regex(/^\+?[\d\s-]{7,15}$/, "Invalid phone number")
        .trim(),
    dateOfBirth: zod_1.z.string().datetime().optional(),
    gender: zod_1.z.enum(["male", "female", "other"]).optional(),
    branch: objectId.optional(),
    department: objectId,
    designation: objectId,
    shift: objectId.optional(),
    reportingManager: objectId.optional(),
    dateOfJoining: zod_1.z.string().datetime(),
    employmentType: zod_1.z
        .enum(["full-time", "part-time", "contract", "intern"])
        .default("full-time"),
    salary: salarySchema,
    bankDetails: bankDetailsSchema,
    address: addressSchema,
    createUserAccount: zod_1.z.boolean().default(false),
    userPassword: zod_1.z.string().min(8).optional(),
});
exports.updateEmployeeSchema = zod_1.z.object({
    firstName: zod_1.z.string().min(1).max(50).trim().optional(),
    lastName: zod_1.z.string().min(1).max(50).trim().optional(),
    phone: zod_1.z
        .string()
        .regex(/^\+?[\d\s-]{7,15}$/)
        .trim()
        .optional(),
    dateOfBirth: zod_1.z.string().datetime().optional(),
    gender: zod_1.z.enum(["male", "female", "other"]).optional(),
    department: objectId.optional(),
    designation: objectId.optional(),
    shift: objectId.optional(),
    reportingManager: objectId.optional(),
    employmentType: zod_1.z
        .enum(["full-time", "part-time", "contract", "intern"])
        .optional(),
    salary: salarySchema.partial().optional(),
    bankDetails: bankDetailsSchema,
    address: addressSchema,
    isActive: zod_1.z.boolean().optional(),
});
exports.listEmployeesQuerySchema = zod_1.z.object({
    page: zod_1.z.coerce.number().int().positive().default(1),
    limit: zod_1.z.coerce.number().int().positive().max(100).default(20),
    sortBy: zod_1.z.string().default("createdAt"),
    sortOrder: zod_1.z.enum(["asc", "desc"]).default("desc"),
    search: zod_1.z.string().optional(),
    branch: objectId.optional(),
    department: objectId.optional(),
    designation: objectId.optional(),
    employmentType: zod_1.z
        .enum(["full-time", "part-time", "contract", "intern"])
        .optional(),
    isActive: zod_1.z
        .string()
        .transform((v) => v === "true")
        .optional(),
});
exports.employeeParamsSchema = zod_1.z.object({
    id: objectId,
});
