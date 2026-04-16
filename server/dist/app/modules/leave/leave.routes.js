"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createLeaveRoutes = createLeaveRoutes;
const express_1 = require("express");
const leave_controller_1 = require("./leave.controller");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
function createLeaveRoutes(_cache) {
    const router = (0, express_1.Router)();
    router.use(jwtAuth_middleware_1.verifyToken);
    /* ============================= */
    /*     EMPLOYEE SELF SERVICE     */
    /* ============================= */
    // Apply leave
    router.post("/apply", (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        body: zod_1.z.object({
            leaveType: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid leave type ID",
            }),
            startDate: zod_1.z.string(),
            endDate: zod_1.z.string(),
            reason: zod_1.z.string().min(5).max(1000),
            isHalfDay: zod_1.z.boolean().optional(),
            halfDayType: zod_1.z.enum(["First-Half", "Second-Half"]).optional(),
            attachments: zod_1.z.array(zod_1.z.string()).optional(),
        }),
    })), leave_controller_1.LeaveController.applyLeave);
    // Get my leaves
    router.get("/my", leave_controller_1.LeaveController.getMyLeaves);
    // Get my leave balance
    router.get("/balance", leave_controller_1.LeaveController.getMyLeaveBalance);
    // Cancel my leave
    router.patch("/:id/cancel", (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid leave ID",
            }),
        }),
        body: zod_1.z.object({
            cancellationReason: zod_1.z.string().optional(),
        }),
    })), leave_controller_1.LeaveController.cancelLeave);
    /* ============================= */
    /*     ADMIN ROUTES              */
    /* ============================= */
    // Get all leaves
    router.get("/", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"), leave_controller_1.LeaveController.getAllLeaves);
    // Get pending leaves count
    router.get("/pending/count", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"), leave_controller_1.LeaveController.getPendingLeavesCount);
    // Get leave stats
    router.get("/stats", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"), leave_controller_1.LeaveController.getLeaveStats);
    // Get leave by ID
    router.get("/:id", (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid leave ID",
            }),
        }),
    })), leave_controller_1.LeaveController.getLeaveById);
    // Approve leave
    router.patch("/:id/approve", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid leave ID",
            }),
        }),
        body: zod_1.z.object({
            comment: zod_1.z.string().optional(),
        }),
    })), leave_controller_1.LeaveController.approveLeave);
    // Reject leave
    router.patch("/:id/reject", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid leave ID",
            }),
        }),
        body: zod_1.z.object({
            rejectionReason: zod_1.z.string().min(5),
        }),
    })), leave_controller_1.LeaveController.rejectLeave);
    return router;
}
