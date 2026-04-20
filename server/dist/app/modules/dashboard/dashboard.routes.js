"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDashboardRoutes = createDashboardRoutes;
const express_1 = require("express");
const dashboard_controller_1 = require("./dashboard.controller");
const authorize_middleware_1 = require("core/middleware/authorize.middleware");
const roles_constant_1 = require("shared/constants/roles.constant");
function createDashboardRoutes(_cache) {
    const router = (0, express_1.Router)();
    router.get("/super-admin", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.SUPER_ADMIN), dashboard_controller_1.DashboardController.getSuperAdminDashboard);
    router.get("/admin", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.ADMIN), dashboard_controller_1.DashboardController.getAdminDashboard);
    router.get("/branch-admin", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.JUNIOR_ADMIN, roles_constant_1.USER_ROLES.BRANCH_ADMIN), dashboard_controller_1.DashboardController.getBranchAdminDashboard);
    router.get("/hr", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.HR), dashboard_controller_1.DashboardController.getHRDashboard);
    router.get("/employee", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.EMPLOYEE), dashboard_controller_1.DashboardController.getEmployeeDashboard);
    return router;
}
