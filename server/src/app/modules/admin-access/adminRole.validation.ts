import { z } from "zod";
import mongoose from "mongoose";

const permissionsSchema = z.array(z.string().min(1)).default([]);

const createRoleSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(80).trim(),
    description: z.string().max(250).trim().optional().default(""),
    permissions: permissionsSchema.refine((items) => items.length > 0, {
      message: "At least one permission is required",
    }),
    company: z
      .string()
      .optional()
      .nullable()
      .refine((value) => !value || mongoose.Types.ObjectId.isValid(value), {
        message: "Company ID is invalid",
      }),
  }),
});

const updateRoleSchema = z.object({
  params: z.object({
    id: z.string().refine((value) => mongoose.Types.ObjectId.isValid(value), {
      message: "Role ID is invalid",
    }),
  }),
  body: z.object({
    name: z.string().min(2).max(80).trim().optional(),
    description: z.string().max(250).trim().optional(),
    permissions: permissionsSchema.optional(),
    isActive: z.boolean().optional(),
  }),
});

const accountBaseSchema = z.object({
  name: z.string().min(2).max(100).trim(),
  email: z.string().email().trim(),
  phone: z.string().min(7).max(20).trim().optional(),
  adminRole: z
    .string()
    .refine((value) => mongoose.Types.ObjectId.isValid(value), {
      message: "Admin role is invalid",
    }),
});

const createAccountSchema = z.object({
  body: accountBaseSchema.extend({
    password: z.string().min(6).max(100),
    allDepartmentsAccess: z.boolean().optional(),
    accessibleDepartments: z.array(z.string()).optional(),
  }),
});

const updateAccountSchema = z.object({
  params: z.object({
    id: z.string().refine((value) => mongoose.Types.ObjectId.isValid(value), {
      message: "Account ID is invalid",
    }),
  }),
  body: accountBaseSchema.partial().extend({
    // empty string means "keep current password", non-empty must be ≥ 6 chars
    password: z
      .string()
      .optional()
      .refine((val) => !val || val.length >= 6, {
        message: "Password must be at least 6 characters",
      }),
    isActive: z.boolean().optional(),
    allDepartmentsAccess: z.boolean().optional(),
    accessibleDepartments: z.array(z.string()).optional(),
    company: z.string().optional().nullable(),
  }),
});

export const adminRoleValidation = {
  createRoleSchema,
  updateRoleSchema,
  createAccountSchema,
  updateAccountSchema,
};
