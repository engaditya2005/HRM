import { z } from "zod";
import mongoose from "mongoose";

export const tenantParamsSchema = z.object({
  id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: "Invalid tenant ID",
  }),
});

export const listTenantsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().trim().optional(),
  isActive: z
    .union([z.literal("true"), z.literal("false")])
    .optional(),
});

export const createTenantSchema = z.object({
  name: z.string().min(2).max(100).trim(),
  code: z
    .string()
    .min(2)
    .max(20)
    .trim()
    .optional()
    .or(z.literal("")),
  phone: z.string().optional(),
  address: z.string().max(500).optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  radius: z.number().min(1).optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().optional(),
  pincode: z.string().optional(),
  logo: z.string().optional(),
  website: z.string().optional(),
  gstNumber: z.string().optional(),
  panNumber: z.string().optional(),
  registrationNumber: z.string().optional(),
  establishedDate: z.string().optional(),

  adminName: z.string().min(2).max(50).trim(),
  adminRole: z.literal("ADMIN"),
  adminEmail: z.string().email().trim(),
  adminPassword: z.string().min(6).max(100),
});

export const updateTenantSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  code: z
    .string()
    .min(2)
    .max(20)
    .trim()
    .optional()
    .or(z.literal("")),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  address: z.string().max(500).optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  radius: z.number().min(1).optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  country: z.string().optional(),
  pincode: z.string().optional(),
  logo: z.string().optional(),
  website: z.string().optional(),
  gstNumber: z.string().optional(),
  panNumber: z.string().optional(),
  registrationNumber: z.string().optional(),
  establishedDate: z.string().optional(),
  isActive: z.boolean().optional(),

  adminName: z.string().min(2).max(50).trim().optional(),
  adminRole: z.literal("ADMIN").optional(),
  adminEmail: z.string().email().trim().optional(),
  adminPassword: z.string().min(6).max(100).optional(),
});

export const updateTenantSelfSchema = z.object({
  logo: z.string().optional(),
  letterSignature: z.string().optional(),
  letterFooter: z.string().max(1000).optional(),
  letterPhone: z.string().max(20).optional(),
  letterEmail: z.string().max(200).optional(),
  letterCIN: z.string().max(100).optional(),
  address: z.string().max(500).optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  radius: z.number().min(1).optional(),
  isOvertimeEnabled: z.boolean().optional(),
  otMinMinutes: z.number().min(0).optional(),
  otApprovalRequired: z.boolean().optional(),
  otMultiplier: z.number().min(1).optional(),
});

export const toggleTenantStatusSchema = z.object({
  isActive: z.boolean(),
});

