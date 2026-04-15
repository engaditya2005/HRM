"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const breakShift_controller_1 = require("./breakShift.controller");
const router = (0, express_1.Router)();
// Authentication required for all routes
router.use(jwtAuth_middleware_1.verifyToken);
/* ============================= */
/*     EMPLOYEE SELF SERVICE     */
/* ============================= */
router.post("/punch", (0, jwtAuth_middleware_1.authorizeRoles)("EMPLOYEE"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    body: zod_1.z.object({
        location: zod_1.z.object({
            latitude: zod_1.z.number(),
            longitude: zod_1.z.number(),
            address: zod_1.z.string().optional(),
        }).optional(),
        method: zod_1.z.enum(["Web", "Mobile", "Biometric", "Manual"]).optional(),
    }),
})), breakShift_controller_1.BreakShiftController.punch);
router.get("/today", (0, jwtAuth_middleware_1.authorizeRoles)("EMPLOYEE"), breakShift_controller_1.BreakShiftController.getTodayPunches);
router.get("/my", (0, jwtAuth_middleware_1.authorizeRoles)("EMPLOYEE"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    query: zod_1.z.object({
        date: zod_1.z.string().optional(),
    }),
})), breakShift_controller_1.BreakShiftController.getPunchesByDate);
/* ============================= */
/*        ADMIN ROUTES           */
/* ============================= */
router.get("/history", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    query: zod_1.z.object({
        employeeId: zod_1.z.string().optional(),
        startDate: zod_1.z.string().optional(),
        endDate: zod_1.z.string().optional(),
        page: zod_1.z.string().optional(),
        limit: zod_1.z.string().optional(),
    }),
})), breakShift_controller_1.BreakShiftController.getPunchHistory);
router.post("/admin/punch", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    body: zod_1.z.object({
        employeeId: zod_1.z.string({ message: "Employee ID is required" }),
        date: zod_1.z.string({ message: "Date is required" }),
        timestamp: zod_1.z.string({ message: "Timestamp is required" }),
        type: zod_1.z.enum(["IN", "OUT"], { message: "Type must be IN or OUT" }),
        reason: zod_1.z.string().optional(),
        location: zod_1.z.object({
            latitude: zod_1.z.number(),
            longitude: zod_1.z.number(),
        }).optional(),
    }),
})), breakShift_controller_1.BreakShiftController.adminAddPunch);
router.patch("/admin/punch/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string({ message: "Punch ID is required" }),
    }),
    body: zod_1.z.object({
        timestamp: zod_1.z.string({ message: "New timestamp is required" }),
        reason: zod_1.z.string().optional(),
    }),
})), breakShift_controller_1.BreakShiftController.adminCorrectPunch);
router.delete("/admin/punch/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string({ message: "Punch ID is required" }),
    }),
})), breakShift_controller_1.BreakShiftController.adminDeletePunch);
exports.default = router;
