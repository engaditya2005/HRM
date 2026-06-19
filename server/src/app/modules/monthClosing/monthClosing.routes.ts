import { Router } from "express";
import { CacheService } from "core/cache/cache.service";
import { verifyToken } from "../../middleware/jwtAuth.middleware";
import { authorizeRoles } from "core/middleware/authorize.middleware";
import { USER_ROLES } from "shared/constants/roles.constant";
import { MonthClosingController } from "./monthClosing.controller";

export function createMonthClosingRoutes(_cache: CacheService): Router {
  const router = Router();
  router.use(verifyToken);

  // Roles that can close a month (Admins only)
  const adminOnly = authorizeRoles(
    USER_ROLES.SUPER_ADMIN,
    USER_ROLES.ADMIN,
    USER_ROLES.JUNIOR_ADMIN,
    USER_ROLES.HR
  );

  // Only Super Admin can reopen
  const superAdminOnly = authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.JUNIOR_ADMIN, USER_ROLES.HR);

  /**
   * GET /api/month-closing/status?month=6&year=2025
   * Check if a specific month is open or closed
   */
  router.get("/status", adminOnly, MonthClosingController.getStatus);

  /**
   * GET /api/month-closing
   * Get audit list of all closing records for the company
   */
  router.get("/", adminOnly, MonthClosingController.getAllRecords);

  /**
   * POST /api/month-closing/close
   * Lock/close a month — prevents editing attendance, leave, payroll
   * Body: { month: number, year: number, closingNote?: string }
   */
  router.post("/close", adminOnly, MonthClosingController.closeMonth);

  /**
   * POST /api/month-closing/reopen
   * Reopen a closed month (Super Admin only)
   * Body: { month: number, year: number, reopenNote?: string }
   */
  router.post("/reopen", superAdminOnly, MonthClosingController.reopenMonth);

  return router;
}
