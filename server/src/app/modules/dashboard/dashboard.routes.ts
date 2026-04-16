import { Router } from "express";
import { CacheService } from "core/cache/cache.service";
import { DashboardController } from "./dashboard.controller";
import { verifyToken, authorizeRoles } from "../../middleware/jwtAuth.middleware";

export function createDashboardRoutes(_cache: CacheService): Router {
  const router = Router();

  router.use(verifyToken);

router.get(
  "/super-admin",
  authorizeRoles("SUPER_ADMIN"),
  DashboardController.getSuperAdminDashboard
);

router.get(
  "/admin",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  DashboardController.getAdminDashboard
);

router.get(
  "/branch-admin",
  authorizeRoles("JUNIOR_ADMIN", "BRANCH_ADMIN"),
  DashboardController.getBranchAdminDashboard
);

router.get(
  "/hr",
  authorizeRoles("HR"),
  DashboardController.getHRDashboard
);

router.get(
  "/employee",
  authorizeRoles("EMPLOYEE"),
  DashboardController.getEmployeeDashboard
);

  return router;
}
