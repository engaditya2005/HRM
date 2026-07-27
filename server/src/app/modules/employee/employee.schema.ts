import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid ObjectId");
const biometricEnrollmentStatusSchema = z.enum([
  "NOT_ENROLLED",
  "PENDING",
  "ENROLLED",
  "FAILED",
]);
const biometricEnrollmentSourceSchema = z.enum(["ADMIN_MAPPING", "DEVICE"]);

const salarySchema = z.object({
  basic: z.number().min(0, "Basic salary must be non-negative"),
  hra: z.number().min(0).default(0),
  conveyance: z.number().min(0).default(0),
  medical: z.number().min(0).default(0),
  special: z.number().min(0).default(0),
});

const bankDetailsSchema = z
  .object({
    beneficiaryName: z.string().optional(),
    bankName: z.string().optional(),
    branchName: z.string().optional(),
    accountNumber: z.string().optional(),
    ifscCode: z.string().optional(),
    panNumber: z.string().optional(),
  })
  .optional();

const addressSchema = z
  .object({
    street: z.string().min(1).max(255),
    addressLine2: z.string().max(255).optional(),
    city: z.string().min(1).max(100),
    state: z.string().min(1).max(100),
    zipCode: z.string().min(4).max(10).optional(),
    country: z.string().min(1).max(100).default("India"),
  })
  .optional();

export const createEmployeeSchema = z.object({
  firstName: z.string().min(1).max(50).trim(),
  lastName: z.string().max(50).trim().optional().default(""),
  email: z.string().email().toLowerCase().trim(),
  phone: z
    .string()
    .regex(/^\+?[\d\s-]{7,15}$/, "Invalid phone number")
    .trim(),
  dateOfBirth: z.string().datetime().optional(),
  gender: z.enum(["Male", "Female", "Others", "male", "female", "other"]).optional(),
  branch: objectId.optional(),
  department: objectId,
  designation: objectId,
  shift: objectId.optional(),
  reportingManager: objectId.optional(),
  dateOfJoining: z.string().datetime(),
  employmentType: z
    .enum(["full-time", "part-time", "contract", "intern"])
    .default("full-time"),
  salary: salarySchema,
  bankDetails: bankDetailsSchema,
  address: addressSchema,
  createUserAccount: z.boolean().default(false),
  userPassword: z.string().min(8).optional(),
  biometricId: z.string().trim().min(1).max(64).optional(),
  biometricDeviceSN: z.string().trim().min(1).max(64).optional(),
  biometricEnrollmentStatus: biometricEnrollmentStatusSchema.optional(),
  biometricEnrolledAt: z.string().datetime().optional(),
  biometricEnrollmentSource: biometricEnrollmentSourceSchema.optional(),
  biometricEnrollmentNotes: z.string().trim().max(500).optional(),
  probationPeriod: z.string().optional(),
  showOfferLetter: z.boolean().default(true).optional(),
  showJoiningLetter: z.boolean().default(true).optional(),
  customOfferLetterText: z.string().optional(),
  customJoiningLetterText: z.string().optional(),
});

export const updateEmployeeSchema = z.object({
  firstName: z.string().min(1).max(50).trim().optional(),
  lastName: z.string().max(50).trim().optional(),
  email: z.string().email().toLowerCase().trim().optional(),
  phone: z
    .string()
    .regex(/^\+?[\d\s-]{7,15}$/)
    .trim()
    .optional(),
  dateOfBirth: z.string().datetime().optional(),
  gender: z.enum(["Male", "Female", "Others", "male", "female", "other"]).optional(),
  department: objectId.optional(),
  designation: objectId.optional(),
  shift: objectId.optional(),
  reportingManager: objectId.optional(),
  employmentType: z
    .enum(["full-time", "part-time", "contract", "intern", "Full-Time", "Part-Time", "Contract", "Intern"])
    .optional(),
  joiningDate: z.string().optional(),
  dateOfJoining: z.string().optional(),
  geofenceEnabled: z.boolean().optional(),
  webAttendanceEnabled: z.boolean().optional(),
  biometricAttendanceEnabled: z.boolean().optional(),
  isOfferAccepted: z.boolean().optional(),
  ctc: z.number().optional(),
  basicSalary: z.number().optional(),
  salaryType: z.string().optional(),
  salaryStructureId: z.string().optional(),
  employerPF: z.string().optional(),
  employerPFIncluded: z.boolean().optional(),
  employerESI: z.string().optional(),
  employerESIIncluded: z.boolean().optional(),
  employerEDLI: z.string().optional(),
  employerLWF: z.string().optional(),
  employeePF: z.string().optional(),
  employeeESI: z.string().optional(),
  employeePT: z.string().optional(),
  employeeLWF: z.string().optional(),
  employeeTDS: z.string().optional(),
  customDeductions: z.array(z.object({
    name: z.string(),
    calculation: z.string().optional(),
    amount: z.number().optional()
  })).optional(),
  customEarnings: z.array(z.object({
    name: z.string(),
    amount: z.number().optional()
  })).optional(),
  salaryEffectiveDate: z.string().optional(),
  uanNumber: z.string().trim().max(12).optional().nullable(), // 12-digit UAN
  esicNumber: z.string().trim().max(17).optional().nullable(), // ESIC IP Number
  salary: salarySchema.partial().optional(),
  bankDetails: bankDetailsSchema.optional(),
  address: addressSchema.optional(),
  permanentAddress: addressSchema.optional(),
  permanentAddressSameAsCurrent: z.boolean().optional(),
  isActive: z.boolean().optional(),
  biometricId: z.string().trim().min(1).max(64).nullable().optional(),
  biometricDeviceSN: z.string().trim().min(1).max(64).nullable().optional(),
  biometricEnrollmentStatus: biometricEnrollmentStatusSchema.optional(),
  biometricEnrolledAt: z.string().datetime().nullable().optional(),
  biometricEnrollmentSource: biometricEnrollmentSourceSchema.nullable().optional(),
  biometricEnrollmentNotes: z.string().trim().max(500).nullable().optional(),
  probationPeriod: z.string().optional(),
  showOfferLetter: z.boolean().optional(),
  showJoiningLetter: z.boolean().optional(),
  customOfferLetterText: z.string().optional(),
  customJoiningLetterText: z.string().optional(),
});

export const listEmployeesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(1000).default(20),
  sortBy: z.string().default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  search: z.string().optional(),
  branch: objectId.optional(),
  department: objectId.optional(),
  designation: objectId.optional(),
  employmentType: z
    .enum(["full-time", "part-time", "contract", "intern"])
    .optional(),
  isActive: z
    .string()
    .transform((v) => v === "true")
    .optional(),
  isOfferAccepted: z
    .string()
    .transform((v) => v === "true")
    .optional(),
});

export const employeeParamsSchema = z.object({
  id: objectId,
});