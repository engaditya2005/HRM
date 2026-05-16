import { Router } from "express";
import { CacheService } from "core/cache/cache.service";
import { LeaveController } from "./leave.controller";
import { verifyToken, authorizeRoles } from "../../middleware/jwtAuth.middleware";
import { validateRequest } from "../../middleware/auth.middleware";
import { z } from "zod";
import mongoose from "mongoose";

export function createLeaveRoutes(_cache: CacheService): Router {
  const router = Router();

  router.use(verifyToken);

/* ============================= */
/*     EMPLOYEE SELF SERVICE     */
/* ============================= */

// Apply leave
router.post(
  "/apply",
  validateRequest(
    z.object({
      body: z.object({
        leaveType: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val) || val === "LWP", {
          message: "Invalid leave type ID",
        }),
        startDate: z.string(),
        endDate: z.string(),
        reason: z.string().min(5).max(1000),
        isHalfDay: z.boolean().optional(),
        halfDayType: z.enum(["First-Half", "Second-Half"]).optional(),
        attachments: z.array(z.string()).optional(),
      }),
    })
  ),
  LeaveController.applyLeave
);

// Get my leaves
router.get("/my", LeaveController.getMyLeaves);

// Get my leave balance
router.get("/balance", LeaveController.getMyLeaveBalance);

// Cancel my leave
router.patch(
  "/:id/cancel",
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid leave ID",
        }),
      }),
      body: z.object({
        cancellationReason: z.string().optional(),
      }),
    })
  ),
  LeaveController.cancelLeave
);

/* ============================= */
/*     ADMIN ROUTES              */
/* ============================= */

// Get employee's leave balance
router.get(
  "/balance/employee/:employeeId",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"),
  validateRequest(
    z.object({
      params: z.object({
        employeeId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid employee ID",
        }),
      }),
    })
  ),
  LeaveController.getEmployeeLeaveBalance
);

// Update leave balance
router.patch(
  "/balance/:id",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid balance ID",
        }),
      }),
      body: z.object({
        totalLeaves: z.number().min(0),
        monthlyCap: z.number().min(0).nullable().optional(),
        monthWiseCaps: z.array(z.number().min(0).nullable()).length(12).optional(),
      }),
    })
  ),
  LeaveController.updateLeaveBalance
);

// Admin apply leave on behalf of employee
router.post(
  "/admin/apply/:employeeId",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"),
  validateRequest(
    z.object({
      params: z.object({
        employeeId: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid employee ID",
        }),
      }),
      body: z.object({
        leaveType: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val) || val === "LWP", {
          message: "Invalid leave type ID",
        }),
        startDate: z.string(),
        endDate: z.string(),
        reason: z.string().min(1).max(1000),
        isHalfDay: z.boolean().optional(),
        halfDayType: z.enum(["First-Half", "Second-Half"]).optional(),
        replaceLWP: z.boolean().optional(),
        autoApprove: z.boolean().optional(),
      }),
    })
  ),
  LeaveController.adminApplyLeave
);

// Get all leaves
router.get(
  "/",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"),
  LeaveController.getAllLeaves
);

// Get pending leaves count
router.get(
  "/pending/count",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"),
  LeaveController.getPendingLeavesCount
);

// Get leave stats
router.get(
  "/stats",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"),
  LeaveController.getLeaveStats
);

// Get leave by ID
router.get(
  "/:id",
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid leave ID",
        }),
      }),
    })
  ),
  LeaveController.getLeaveById
);

// Approve leave
router.patch(
  "/:id/approve",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid leave ID",
        }),
      }),
      body: z.object({
        comment: z.string().optional(),
      }),
    })
  ),
  LeaveController.approveLeave
);

// Reject leave
router.patch(
  "/:id/reject",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid leave ID",
        }),
      }),
      body: z.object({
        rejectionReason: z.string().min(5),
      }),
    })
  ),
  LeaveController.rejectLeave
);

  return router;
}
