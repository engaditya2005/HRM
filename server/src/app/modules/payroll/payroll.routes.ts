import { Router } from "express";
import { CacheService } from "core/cache/cache.service";
import { PayrollController } from "./payroll.controller";
import { SalaryStructureController } from "./salaryStructure.controller";
import { verifyToken, authorizeRoles, checkPermission } from "../../middleware/jwtAuth.middleware";
import { validateRequest } from "../../middleware/auth.middleware";
import { z } from "zod";
import mongoose from "mongoose";

export function createPayrollRoutes(_cache: CacheService): Router {
  const router = Router();

  router.use(verifyToken);

/* ============================================ */
/*       SALARY STRUCTURE ROUTES                */
/* ============================================ */

// Create salary structure
router.post(
  "/salary-structure",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  SalaryStructureController.create
);

// Get all salary structures
router.get(
  "/salary-structure",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"),
  SalaryStructureController.getAll
);

// Get salary structure by ID
router.get(
  "/salary-structure/:id",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid structure ID",
        }),
      }),
    })
  ),
  SalaryStructureController.getById
);

// Update salary structure
router.put(
  "/salary-structure/:id",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid structure ID",
        }),
      }),
    })
  ),
  SalaryStructureController.update
);

// Delete salary structure
router.delete(
  "/salary-structure/:id",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid structure ID",
        }),
      }),
    })
  ),
  SalaryStructureController.delete
);

/* ============================= */
/*     EMPLOYEE SELF SERVICE     */
/* ============================= */

// Get my payslips
router.get("/my", PayrollController.getMyPayslips);

/* ============================= */
/*     ADMIN ROUTES              */
/* ============================= */

// Generate single payroll
router.post(
  "/generate",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  checkPermission("PAYROLL_GENERATE"),
  validateRequest(
    z.object({
      body: z.object({
        employee: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid employee ID",
        }),
        month: z.number().min(1).max(12),
        year: z.number().min(2020).max(2100),
        salaryStructureId: z.string().optional(), // optional — if omitted, uses default structure
      }),
    })
  ),
  PayrollController.generatePayroll
);

// Bulk generate payroll
router.post(
  "/bulk-generate",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  checkPermission("PAYROLL_GENERATE"),
  validateRequest(
    z.object({
      body: z.object({
        company: z.string().optional(),
        month: z.number().min(1).max(12),
        year: z.number().min(2020).max(2100),
        salaryStructureId: z.string().optional(), // optional — uses default if not provided
      }),
    })
  ),
  PayrollController.bulkGeneratePayroll
);

// Get payroll summary
router.get(
  "/summary",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  PayrollController.getPayrollSummary
);

// Export payroll to CSV
router.get(
  "/export",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  checkPermission("PAYROLL_VIEW"),
  PayrollController.exportPayrollToCSV
);

// Get all payrolls
router.get(
  "/",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"),
  checkPermission("PAYROLL_VIEW"),
  PayrollController.getAllPayrolls
);

// Download payslip PDF
router.get(
  "/:id/payslip",
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid payroll ID",
        }),
      }),
    })
  ),
  PayrollController.downloadPayslip
);

// Get payroll by ID
router.get(
  "/:id",
  checkPermission("PAYROLL_VIEW"),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid payroll ID",
        }),
      }),
    })
  ),
  PayrollController.getPayrollById
);

// Update payroll
router.put(
  "/:id",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  checkPermission("PAYROLL_UPDATE"),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid payroll ID",
        }),
      }),
    })
  ),
  PayrollController.updatePayroll
);

// Approve payroll
router.patch(
  "/:id/approve",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid payroll ID",
        }),
      }),
    })
  ),
  PayrollController.approvePayroll
);

// Mark as paid
router.patch(
  "/:id/paid",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid payroll ID",
        }),
      }),
      body: z.object({
        paymentMethod: z.enum(["Bank Transfer", "Cash", "Cheque"]),
        transactionId: z.string().optional(),
      }),
    })
  ),
  PayrollController.markAsPaid
);

// Delete payroll
router.delete(
  "/:id",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  validateRequest(
    z.object({
      params: z.object({
        id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
          message: "Invalid payroll ID",
        }),
      }),
    })
  ),
  PayrollController.deletePayroll
);

  return router;
}
