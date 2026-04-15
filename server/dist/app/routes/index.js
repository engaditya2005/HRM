"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
// Auth
const auth_routes_1 = __importDefault(require("../modules/auth/auth.routes"));
// User Management
const user_routes_1 = __importDefault(require("../modules/user/user.routes"));
// Company Management
const company_routes_1 = __importDefault(require("../modules/company/company.routes"));
const branch_routes_1 = __importDefault(require("../modules/branch/branch.routes"));
const department_routes_1 = __importDefault(require("../modules/department/department.routes"));
const designation_routes_1 = __importDefault(require("../modules/designation/designation.routes"));
// Employee Management
const employee_routes_1 = __importDefault(require("../modules/employee/employee.routes"));
const shift_routes_1 = __importDefault(require("../modules/shift/shift.routes"));
const roster_routes_1 = __importDefault(require("../modules/roster/roster.routes"));
// Attendance & Leave
const attendance_routes_1 = __importDefault(require("../modules/attendence/attendance.routes"));
const attendance_cron_routes_1 = __importDefault(require("../modules/attendance/attendance.cron.routes"));
const leave_routes_1 = __importDefault(require("../modules/leave/leave.routes"));
const leaveType_routes_1 = __importDefault(require("../modules/leave/leaveType.routes"));
// Payroll
const payroll_routes_1 = __importDefault(require("../modules/payroll/payroll.routes"));
// Dashboard
const dashboard_routes_1 = __importDefault(require("../modules/dashboard/dashboard.routes"));
const branchAdmin_routes_1 = __importDefault(require("../modules/branch-admin/branchAdmin.routes"));
const breakShift_routes_1 = __importDefault(require("../modules/breakshift/breakShift.routes")); // Break/Split Shift
const router = (0, express_1.Router)();
/* ============================= */
/*          API ROUTES           */
/* ============================= */
// Health Check
router.get("/health", (_req, res) => {
    res.json({
        success: true,
        message: "HRM API is running! 🚀",
        timestamp: new Date().toISOString(),
    });
});
// Authentication
router.use("/auth", auth_routes_1.default);
// User Management (Admin users)
router.use("/users", user_routes_1.default);
// Company Management (SUPER_ADMIN only)
router.use("/companies", company_routes_1.default);
// Branch Management
router.use("/branches", branch_routes_1.default);
// Department Management
router.use("/departments", department_routes_1.default);
// Designation Management
router.use("/designations", designation_routes_1.default);
// Employee Management
router.use("/employees", employee_routes_1.default);
router.use("/shifts", shift_routes_1.default);
router.use("/rosters", roster_routes_1.default);
// Attendance Management
router.use("/attendance", attendance_routes_1.default);
router.use("/attendance", attendance_cron_routes_1.default);
// Leave Management
router.use("/leaves", leave_routes_1.default);
router.use("/leave-types", leaveType_routes_1.default);
// Payroll Management
router.use("/payroll", payroll_routes_1.default);
// Dashboard
router.use("/dashboard", dashboard_routes_1.default);
// Branch Admin Management
router.use("/branch-admin", branchAdmin_routes_1.default);
router.use("/break-attendance", breakShift_routes_1.default); // Break/Split Shift Punches
exports.default = router;
