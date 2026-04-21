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
  }),
});

const updateAccountSchema = z.object({
  params: z.object({
    id: z.string().refine((value) => mongoose.Types.ObjectId.isValid(value), {
      message: "Account ID is invalid",
    }),
  }),
  body: accountBaseSchema.partial().extend({
    password: z.string().min(6).max(100).optional(),
    isActive: z.boolean().optional(),
  }),
});

export const adminRoleValidation = {
  createRoleSchema,
  updateRoleSchema,
  createAccountSchema,
  updateAccountSchema,
};
