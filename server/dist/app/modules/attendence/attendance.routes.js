"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAttendanceRoutes = createAttendanceRoutes;
const express_1 = require("express");
const attendance_controller_1 = require("./attendance.controller");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
function createAttendanceRoutes(_cache) {
    const router = (0, express_1.Router)();
    router.use(jwtAuth_middleware_1.verifyToken);
    // Allow branch/junior admin to access attendance without explicit permission flags
    const allowBranchAdminOr = (permission) => {
        return (req, res, next) => {
            const user = res.locals.user;
            if ((user === null || user === void 0 ? void 0 : user.role) === "BRANCH_ADMIN" || (user === null || user === void 0 ? void 0 : user.role) === "JUNIOR_ADMIN") {
                return next();
            }
            return (0, jwtAuth_middleware_1.checkPermission)(permission)(req, res, next);
        };
    };
    /* ============================= */
    /*     EMPLOYEE SELF SERVICE     */
    /* ============================= */
    // Check In
    router.post("/check-in", (0, jwtAuth_middleware_1.authorizeRoles)("EMPLOYEE"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        body: zod_1.z.object({
            checkInLocation: zod_1.z
                .object({
                latitude: zod_1.z.number(),
                longitude: zod_1.z.number(),
                address: zod_1.z.string().optional(),
            })
                .optional(),
            checkInImage: zod_1.z.string().optional(),
            checkInDevice: zod_1.z.string().optional(),
            checkInMethod: zod_1.z.enum(["Mobile", "Biometric", "Web", "Manual"]).optional(),
        }),
    })), attendance_controller_1.AttendanceController.checkIn);
    // Check Out
    router.post("/check-out", (0, jwtAuth_middleware_1.authorizeRoles)("EMPLOYEE"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        body: zod_1.z.object({
            checkOutLocation: zod_1.z
                .object({
                latitude: zod_1.z.number(),
                longitude: zod_1.z.number(),
                address: zod_1.z.string().optional(),
            })
                .optional(),
            checkOutImage: zod_1.z.string().optional(),
            checkOutDevice: zod_1.z.string().optional(),
            checkOutMethod: zod_1.z.enum(["Mobile", "Biometric", "Web", "Manual"]).optional(),
        }),
    })), attendance_controller_1.AttendanceController.checkOut);
    // Manual check-in by admin (uses roster/shift logic)
    router.post("/manual-check-in", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN"), allowBranchAdminOr("ATTENDANCE_MARK"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        body: zod_1.z.object({
            employee: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid employee ID",
            }),
        }),
    })), attendance_controller_1.AttendanceController.manualCheckIn);
    // Manual check-out by admin (uses roster/shift logic)
    router.post("/manual-check-out", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN"), allowBranchAdminOr("ATTENDANCE_MARK"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        body: zod_1.z.object({
            employee: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid employee ID",
            }),
        }),
    })), attendance_controller_1.AttendanceController.manualCheckOut);
    // Get today's attendance
    router.get("/today", (0, jwtAuth_middleware_1.authorizeRoles)("EMPLOYEE"), attendance_controller_1.AttendanceController.getTodayAttendance);
    // Get my attendance
    router.get("/my", (0, jwtAuth_middleware_1.authorizeRoles)("EMPLOYEE"), attendance_controller_1.AttendanceController.getMyAttendance);
    /* ============================= */
    /*     ADMIN ROUTES              */
    /* ============================= */
    // Get attendance by date range
    router.get("/", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN"), allowBranchAdminOr("ATTENDANCE_VIEW"), attendance_controller_1.AttendanceController.getAttendanceByDateRange);
    // Get attendance stats
    router.get("/stats", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), attendance_controller_1.AttendanceController.getAttendanceStats);
    // Mark attendance manually
    router.post("/mark", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN"), allowBranchAdminOr("ATTENDANCE_MARK"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        body: zod_1.z.object({
            employee: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid employee ID",
            }),
            date: zod_1.z.string(),
            status: zod_1.z.enum(["Present", "Absent", "Half-Day", "Late", "On-Leave", "Holiday", "Week-Off", "MCO"]),
            checkIn: zod_1.z.string().optional(),
            checkOut: zod_1.z.string().optional(),
            notes: zod_1.z.string().optional(),
        }),
    })), attendance_controller_1.AttendanceController.markAttendance);
    // Get employee attendance
    router.get("/employee/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN"), allowBranchAdminOr("ATTENDANCE_VIEW"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid employee ID",
            }),
        }),
    })), attendance_controller_1.AttendanceController.getEmployeeAttendance);
    // Regularize attendance
    router.patch("/:id/regularize", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid attendance ID",
            }),
        }),
        body: zod_1.z.object({
            status: zod_1.z.enum(["Present", "Absent", "Half-Day", "Late", "On-Leave"]).optional(),
            checkIn: zod_1.z.string().optional(),
            checkOut: zod_1.z.string().optional(),
            regularizationReason: zod_1.z.string(),
        }),
    })), attendance_controller_1.AttendanceController.regularizeAttendance);
    // Manual trigger for attendance cron check (for testing/recovery)
    router.get("/trigger-check", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN"), attendance_controller_1.AttendanceController.triggerAttendanceCheck);
    return router;
}
