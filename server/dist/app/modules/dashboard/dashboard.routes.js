"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDashboardRoutes = createDashboardRoutes;
const express_1 = require("express");
const dashboard_controller_1 = require("./dashboard.controller");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
function createDashboardRoutes(_cache) {
    const router = (0, express_1.Router)();
    router.use(jwtAuth_middleware_1.verifyToken);
    router.get("/super-admin", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN"), dashboard_controller_1.DashboardController.getSuperAdminDashboard);
    router.get("/admin", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), dashboard_controller_1.DashboardController.getAdminDashboard);
    router.get("/branch-admin", (0, jwtAuth_middleware_1.authorizeRoles)("JUNIOR_ADMIN", "BRANCH_ADMIN"), dashboard_controller_1.DashboardController.getBranchAdminDashboard);
    router.get("/hr", (0, jwtAuth_middleware_1.authorizeRoles)("HR"), dashboard_controller_1.DashboardController.getHRDashboard);
    router.get("/employee", (0, jwtAuth_middleware_1.authorizeRoles)("EMPLOYEE"), dashboard_controller_1.DashboardController.getEmployeeDashboard);
    return router;
}
