import { Router } from "express";
import { CacheService } from "core/cache/cache.service";
import { createAuthenticateMiddleware } from "core/middleware/authenticate.middleware";
import { tenantContextMiddleware } from "core/middleware/tenant-context.middleware";

import { createAuthRoutes } from "../modules/auth/auth.routes";
import { createUserRoutes } from "../modules/user/user.routes";
import { createTenantRoutes } from "../modules/tenant/tenant.routes";
import { createBranchRoutes } from "../modules/branch/branch.routes";
import { createDepartmentRoutes } from "../modules/department/department.routes";
import { createDesignationRoutes } from "../modules/designation/designation.routes";
import { createEmployeeRoutes } from "../modules/employee/employee.routes";
import { createShiftRoutes } from "../modules/shift/shift.routes";
import { createRosterRoutes } from "../modules/roster/roster.routes";
import { createAttendanceRoutes } from "../modules/attendence/attendance.routes";
import attendanceCronRoutes from "../modules/attendance/attendance.cron.routes";
import leaveTypeRoutes from "../modules/leave/leaveType.routes";
import { createLeaveRoutes } from "../modules/leave/leave.routes";
import compOffRequestRoutes from "../modules/leave/compOffRequest.routes";
import { createPayrollRoutes } from "../modules/payroll/payroll.routes";
import { createDashboardRoutes } from "../modules/dashboard/dashboard.routes";
import branchAdminRoutes from "../modules/branch-admin/branchAdmin.routes";
import breakShiftRoutes from "../modules/breakshift/breakShift.routes";
import { createAdminRoleRoutes } from "../modules/admin-access/adminRole.routes";
import { createBiometricAdminRoutes } from "../modules/biometric/biometric.admin.routes";
import { createReportsRoutes } from "../modules/reports/reports.routes";
import documentRoutes from "../modules/document/document.routes";
import { createExpenseRoutes } from "../modules/expense/expense.routes";
import { createMonthClosingRoutes } from "../modules/monthClosing/monthClosing.routes";

export function createAppRoutes(cache: CacheService): Router {
  const router = Router();

  router.get("/health", (_req, res) => {
    res.json({
      success: true,
      message: "HRM API is running! 🚀",
      timestamp: new Date().toISOString(),
    });
  });

  router.use("/auth", createAuthRoutes(cache));

  const authenticate = createAuthenticateMiddleware(cache);
  router.use(authenticate);
  router.use(tenantContextMiddleware);

  router.use("/users", createUserRoutes(cache));

  router.use("/tenants", createTenantRoutes(cache));

  router.use("/branches", createBranchRoutes(cache));

  router.use("/departments", createDepartmentRoutes(cache));

  router.use("/designations", createDesignationRoutes(cache));

  router.use("/employees", createEmployeeRoutes(cache));
  router.use("/shifts", createShiftRoutes(cache));
  router.use("/rosters", createRosterRoutes(cache));

  router.use("/attendance", createAttendanceRoutes(cache));
  router.use("/attendance", attendanceCronRoutes);

  router.use("/leaves", createLeaveRoutes(cache));
  router.use("/leave-types", leaveTypeRoutes);
  router.use("/comp-off-requests", compOffRequestRoutes);

  router.use("/payroll", createPayrollRoutes(cache));

  router.use("/dashboard", createDashboardRoutes(cache));

  router.use("/branch-admin", branchAdminRoutes);
  router.use("/admin-access", createAdminRoleRoutes(cache));
  router.use("/break-attendance", breakShiftRoutes);
  router.use("/biometric", createBiometricAdminRoutes());
  router.use("/reports", createReportsRoutes());
  router.use("/documents", documentRoutes);
  router.use("/expenses", createExpenseRoutes(cache));
  router.use("/month-closing", createMonthClosingRoutes(cache));

  return router;
}
