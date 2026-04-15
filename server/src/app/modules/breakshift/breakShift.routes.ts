import { Router } from "express";
import { z } from "zod";
import mongoose from "mongoose";
import { verifyToken, authorizeRoles } from "../../middleware/jwtAuth.middleware";
import { validateRequest } from "../../middleware/auth.middleware";
import { BreakShiftController } from "./breakShift.controller";

const router = Router();

// Authentication required for all routes
router.use(verifyToken);

/* ============================= */
/*     EMPLOYEE SELF SERVICE     */
/* ============================= */

router.post(
  "/punch",
  authorizeRoles("EMPLOYEE"),
  validateRequest(
    z.object({
      body: z.object({
        location: z.object({
          latitude: z.number(),
          longitude: z.number(),
          address: z.string().optional(),
        }).optional(),
        method: z.enum(["Web", "Mobile", "Biometric", "Manual"]).optional(),
      }),
    })
  ),
  BreakShiftController.punch
);

router.get(
  "/today",
  authorizeRoles("EMPLOYEE"),
  BreakShiftController.getTodayPunches
);

router.get(
  "/my",
  authorizeRoles("EMPLOYEE"),
  validateRequest(
    z.object({
      query: z.object({
        date: z.string().optional(),
      }),
    })
  ),
  BreakShiftController.getPunchesByDate
);

/* ============================= */
/*        ADMIN ROUTES           */
/* ============================= */

router.get(
  "/history",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"),
  validateRequest(
    z.object({
      query: z.object({
        employeeId: z.string().optional(),
        startDate: z.string().optional(),
        endDate: z.string().optional(),
        page: z.string().optional(),
        limit: z.string().optional(),
      }),
    })
  ),
  BreakShiftController.getPunchHistory
);

router.post(
  "/admin/punch",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN"),
  validateRequest(
    z.object({
      body: z.object({
        employeeId: z.string({ message: "Employee ID is required" }),
        date: z.string({ message: "Date is required" }),
        timestamp: z.string({ message: "Timestamp is required" }),
        type: z.enum(["IN", "OUT"], { message: "Type must be IN or OUT" }),
        reason: z.string().optional(),
        location: z.object({
          latitude: z.number(),
          longitude: z.number(),
        }).optional(),
      }),
    })
  ),
  BreakShiftController.adminAddPunch
);

router.patch(
  "/admin/punch/:id",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN"),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string({ message: "Punch ID is required" }),
      }),
      body: z.object({
        timestamp: z.string({ message: "New timestamp is required" }),
        reason: z.string().optional(),
      }),
    })
  ),
  BreakShiftController.adminCorrectPunch
);

router.delete(
  "/admin/punch/:id",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN"),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string({ message: "Punch ID is required" }),
      }),
    })
  ),
  BreakShiftController.adminDeletePunch
);

export default router;
