"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BranchAdminValidation = void 0;
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
const EMPLOYMENT_TYPES = [
    "Full-Time",
    "Part-Time",
    "Contract",
    "Intern",
    "Probation",
];
const employeeProfileSchema = zod_1.z
    .object({
    firstName: zod_1.z.string().min(2).max(50).trim(),
    lastName: zod_1.z.string().min(2).max(50).trim(),
    email: zod_1.z.string().email().trim(),
    phone: zod_1.z.string().min(7).max(20).trim(),
    department: zod_1.z
        .string()
        .refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
        message: "Invalid department ID",
    }),
    designation: zod_1.z
        .string()
        .refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
        message: "Invalid designation ID",
    }),
    joiningDate: zod_1.z.string().min(1).refine((val) => !Number.isNaN(Date.parse(val)), {
        message: "Invalid joining date",
    }),
    basicSalary: zod_1.z.number().nonnegative(),
    employmentType: zod_1.z.enum(EMPLOYMENT_TYPES),
    geofenceEnabled: zod_1.z.boolean().optional(),
})
    .strict();
const createStaffSchema = zod_1.z
    .object({
    body: zod_1.z
        .object({
        name: zod_1.z.string().min(2).max(100).trim(),
        email: zod_1.z.string().email().trim(),
        phone: zod_1.z.string().min(7).max(20).trim(),
        password: zod_1.z.string().min(6).max(100),
        role: zod_1.z.enum(["HR", "JUNIOR_ADMIN", "EMPLOYEE", "ADMIN", "MANAGER"]),
        permissions: zod_1.z.array(zod_1.z.string().min(1)).optional(),
        employee: employeeProfileSchema.optional(),
        accessibleDepartments: zod_1.z.array(zod_1.z.string()).optional(),
        allDepartmentsAccess: zod_1.z.boolean().optional(),
        company: zod_1.z.string().optional().nullable(),
        branch: zod_1.z.string().optional().nullable(),
    })
        .strict()
        .superRefine((data, ctx) => {
        var _a;
        if (data.role === "EMPLOYEE" && !data.employee) {
            ctx.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                message: "Employee profile is required when role is EMPLOYEE",
                path: ["employee"],
            });
        }
        if (data.role !== "EMPLOYEE" && data.employee) {
            ctx.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                message: "Employee profile is only allowed when role is EMPLOYEE",
                path: ["employee"],
            });
        }
        if ((data.role === "HR" || data.role === "JUNIOR_ADMIN") &&
            (!data.permissions || data.permissions.length === 0)) {
            ctx.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                message: "At least one permission is required for HR/JUNIOR_ADMIN",
                path: ["permissions"],
            });
        }
        if (data.role === "EMPLOYEE" && ((_a = data.permissions) === null || _a === void 0 ? void 0 : _a.length)) {
            ctx.addIssue({
                code: zod_1.z.ZodIssueCode.custom,
                message: "Permissions are not allowed for EMPLOYEE role",
                path: ["permissions"],
            });
        }
    }),
});
exports.BranchAdminValidation = {
    createStaffSchema,
};
