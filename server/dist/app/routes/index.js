"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAppRoutes = createAppRoutes;
const express_1 = require("express");
const authenticate_middleware_1 = require("core/middleware/authenticate.middleware");
const tenant_context_middleware_1 = require("core/middleware/tenant-context.middleware");
const auth_routes_1 = require("../modules/auth/auth.routes");
const user_routes_1 = require("../modules/user/user.routes");
const tenant_routes_1 = require("../modules/tenant/tenant.routes");
const branch_routes_1 = require("../modules/branch/branch.routes");
const department_routes_1 = require("../modules/department/department.routes");
const designation_routes_1 = require("../modules/designation/designation.routes");
const employee_routes_1 = require("../modules/employee/employee.routes");
const shift_routes_1 = require("../modules/shift/shift.routes");
const roster_routes_1 = require("../modules/roster/roster.routes");
const attendance_routes_1 = require("../modules/attendence/attendance.routes");
const attendance_cron_routes_1 = __importDefault(require("../modules/attendance/attendance.cron.routes"));
const leaveType_routes_1 = __importDefault(require("../modules/leave/leaveType.routes"));
const leave_routes_1 = require("../modules/leave/leave.routes");
const payroll_routes_1 = require("../modules/payroll/payroll.routes");
const dashboard_routes_1 = require("../modules/dashboard/dashboard.routes");
const branchAdmin_routes_1 = __importDefault(require("../modules/branch-admin/branchAdmin.routes"));
const breakShift_routes_1 = __importDefault(require("../modules/breakshift/breakShift.routes"));
const adminRole_routes_1 = require("../modules/admin-access/adminRole.routes");
function createAppRoutes(cache) {
    const router = (0, express_1.Router)();
    router.get("/health", (_req, res) => {
        res.json({
            success: true,
            message: "HRM API is running! 🚀",
            timestamp: new Date().toISOString(),
        });
    });
    router.use("/auth", (0, auth_routes_1.createAuthRoutes)(cache));
    const authenticate = (0, authenticate_middleware_1.createAuthenticateMiddleware)(cache);
    router.use(authenticate);
    router.use(tenant_context_middleware_1.tenantContextMiddleware);
    router.use("/users", (0, user_routes_1.createUserRoutes)(cache));
    router.use("/tenants", (0, tenant_routes_1.createTenantRoutes)(cache));
    router.use("/branches", (0, branch_routes_1.createBranchRoutes)(cache));
    router.use("/departments", (0, department_routes_1.createDepartmentRoutes)(cache));
    router.use("/designations", (0, designation_routes_1.createDesignationRoutes)(cache));
    router.use("/employees", (0, employee_routes_1.createEmployeeRoutes)(cache));
    router.use("/shifts", (0, shift_routes_1.createShiftRoutes)(cache));
    router.use("/rosters", (0, roster_routes_1.createRosterRoutes)(cache));
    router.use("/attendance", (0, attendance_routes_1.createAttendanceRoutes)(cache));
    router.use("/attendance", attendance_cron_routes_1.default);
    router.use("/leaves", (0, leave_routes_1.createLeaveRoutes)(cache));
    router.use("/leave-types", leaveType_routes_1.default);
    router.use("/payroll", (0, payroll_routes_1.createPayrollRoutes)(cache));
    router.use("/dashboard", (0, dashboard_routes_1.createDashboardRoutes)(cache));
    router.use("/branch-admin", branchAdmin_routes_1.default);
    router.use("/admin-access", (0, adminRole_routes_1.createAdminRoleRoutes)(cache));
    router.use("/break-attendance", breakShift_routes_1.default);
    return router;
}
