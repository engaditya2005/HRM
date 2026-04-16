import { Router, RequestHandler } from "express";
import { CacheService } from "./cache/cache.service";

import { createAuthRoutes } from "../app/modules/auth/auth.routes";
import { createUserRoutes } from "../app/modules/user/user.routes";
import { createTenantRoutes } from "../app/modules/tenant/tenant.routes";
import { createBranchRoutes } from "../app/modules/branch/branch.routes";
import { createDepartmentRoutes } from "../app/modules/department/department.routes";
import { createDesignationRoutes } from "../app/modules/designation/designation.routes";
import { createEmployeeRoutes } from "../app/modules/employee/employee.routes";
import { createShiftRoutes } from "../app/modules/shift/shift.routes";
import { createRosterRoutes } from "../app/modules/roster/roster.routes";
import { createAttendanceRoutes } from "../app/modules/attendence/attendance.routes";
import { createLeaveRoutes } from "../app/modules/leave/leave.routes";
import { createPayrollRoutes } from "../app/modules/payroll/payroll.routes";
import { createDashboardRoutes } from "../app/modules/dashboard/dashboard.routes";

export function createApiRouter(
  cache: CacheService,
  authenticate: RequestHandler,
  tenantContext: RequestHandler
): Router {
  const router = Router();

  router.use("/auth", createAuthRoutes(cache));
  router.use("/users", createUserRoutes(cache));
  router.use(authenticate, tenantContext);

  router.use("/tenants", createTenantRoutes(cache));
  router.use("/branches", createBranchRoutes(cache));
  router.use("/departments", createDepartmentRoutes(cache));
  router.use("/designations", createDesignationRoutes(cache));

  router.use("/employees", createEmployeeRoutes(cache));
  router.use("/shifts", createShiftRoutes(cache));
  router.use("/rosters", createRosterRoutes(cache));

  router.use("/attendance", createAttendanceRoutes(cache));
  router.use("/leaves", createLeaveRoutes(cache));
  router.use("/payroll", createPayrollRoutes(cache));
  router.use("/dashboard", createDashboardRoutes(cache));

  return router;
}

