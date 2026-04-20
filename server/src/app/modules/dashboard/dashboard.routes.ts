import { Router } from "express";
import { CacheService } from "core/cache/cache.service";
import { DashboardController } from "./dashboard.controller";
import { authorizeRoles } from "core/middleware/authorize.middleware";
import { USER_ROLES } from "shared/constants/roles.constant";

export function createDashboardRoutes(_cache: CacheService): Router {
  const router = Router();

router.get(
  "/super-admin",
  authorizeRoles(USER_ROLES.SUPER_ADMIN),
  DashboardController.getSuperAdminDashboard
);

router.get(
  "/admin",
  authorizeRoles(USER_ROLES.ADMIN),
  DashboardController.getAdminDashboard
);

router.get(
  "/branch-admin",
  authorizeRoles(USER_ROLES.JUNIOR_ADMIN, USER_ROLES.BRANCH_ADMIN),
  DashboardController.getBranchAdminDashboard
);

router.get(
  "/hr",
  authorizeRoles(USER_ROLES.HR),
  DashboardController.getHRDashboard
);

router.get(
  "/employee",
  authorizeRoles(USER_ROLES.EMPLOYEE),
  DashboardController.getEmployeeDashboard
);

  return router;
}
