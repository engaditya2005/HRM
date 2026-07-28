import { z } from "zod";
import mongoose from "mongoose";

export const createTenantValidationSchema = z.object({
  body: z.object({
    name: z
      .string({ message: "Tenant name is required" })
      .min(2, { message: "Name must be at least 2 characters" })
      .max(100, { message: "Name must be less than 100 characters" })
      .trim(),
    code: z.preprocess(
      (val) => {
        if (typeof val !== "string") return val;
        const trimmed = val.trim();
        return trimmed === "" ? undefined : trimmed;
      },
      z.string().min(2).max(20).optional()
    ),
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
    adminRole: z.string().refine((val) => val === "ADMIN", {
      message: "Admin role must be ADMIN",
    }),
    adminEmail: z.string().email().trim(),
    adminPassword: z.string().min(6).max(100),
  }),
});

export const updateTenantValidationSchema = z.object({
  params: z.object({
    id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
      message: "Invalid tenant ID",
    }),
  }),
  body: z.object({
    name: z.string().min(2).max(100).optional(),
    code: z.preprocess(
      (val) => {
        if (typeof val !== "string") return val;
        const trimmed = val.trim();
        return trimmed === "" ? undefined : trimmed;
      },
      z.string().min(2).max(20).optional()
    ),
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
    adminRole: z.string().refine((val) => val === "ADMIN", {
      message: "Admin role must be ADMIN",
    }).optional(),
    adminEmail: z.string().email().trim().optional(),
    adminPassword: z.string().min(6).max(100).optional(),
  }),
});

export const toggleStatusValidationSchema = z.object({
  params: z.object({
    id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
      message: "Invalid tenant ID",
    }),
  }),
  body: z.object({
    isActive: z.boolean({ message: "isActive is required" }),
  }),
});

export const TenantValidations = {
  createTenantValidationSchema,
  updateTenantValidationSchema,
  toggleStatusValidationSchema,
  updateTenantSelfValidationSchema: z.object({
    body: z.object({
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
    }),
  }),
};

