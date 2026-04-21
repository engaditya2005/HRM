import { z } from "zod";
import { USER_ROLES } from "shared/constants/roles.constant";

export const loginSchema = z.object({
  email: z.string().email("Invalid email address").toLowerCase().trim(),
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z
  .object({
    name: z.string().min(1).max(100).trim(),
    email: z.string().email().toLowerCase().trim(),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
        "Password must contain lowercase, uppercase, and number"
      ),
    phone: z.string().optional(),
    role: z.nativeEnum(USER_ROLES as any).default("EMPLOYEE"),
    companyName: z.string().min(1).max(200).optional(),
    company: z.string().regex(/^[a-f\d]{24}$/i).optional(),
    branch: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  })
  .refine(
    (data) => {
      if (data.role === "ADMIN" && !data.companyName) {
        return false;
      }
      return true;
    },
    { message: "Company name is required for admin registration", path: ["companyName"] }
  );

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});

export const switchUserSchema = z.object({
  targetUserId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid user ID"),
});