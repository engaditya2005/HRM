"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createShiftRoutes = createShiftRoutes;
const express_1 = require("express");
const mongoose_1 = __importDefault(require("mongoose"));
const zod_1 = require("zod");
const shift_controller_1 = require("./shift.controller");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const tenant_context_middleware_1 = require("../../../core/middleware/tenant-context.middleware");
function createShiftRoutes(_cache) {
    const router = (0, express_1.Router)();
    router.use(jwtAuth_middleware_1.verifyToken);
    router.use(tenant_context_middleware_1.tenantContextMiddleware);
    const daysSchema = zod_1.z.enum([
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
    ]);
    // Create shift — open to all admin roles, no extra permission check needed
    router.post("/", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "HR"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        body: zod_1.z.object({
            company: zod_1.z.string().optional(),
            branch: zod_1.z.string().optional(),
            name: zod_1.z.string().min(2).max(80),
            code: zod_1.z.string().min(2).max(20),
            description: zod_1.z.string().max(250).optional(),
            type: zod_1.z.enum(["Regular", "Break"]).optional(),
            startTime: zod_1.z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional().or(zod_1.z.literal("")),
            endTime: zod_1.z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/).optional().or(zod_1.z.literal("")),
            slots: zod_1.z.array(zod_1.z.object({
                startTime: zod_1.z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
                endTime: zod_1.z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/),
            })).optional(),
            gracePeriodMinutes: zod_1.z.number().min(0).max(180).optional(),
            breakDurationMinutes: zod_1.z.number().min(0).max(480).optional(),
            weeklyOff: zod_1.z.array(daysSchema).optional(),
            isNightShift: zod_1.z.boolean().optional(),
            isDefault: zod_1.z.boolean().optional(),
            earlyCheckInAllowed: zod_1.z.number().optional(),
            lateCheckOutAllowed: zod_1.z.number().optional(),
        }),
    })), shift_controller_1.ShiftController.createShift);
    // Get all shifts — any authenticated admin can view
    router.get("/", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"), shift_controller_1.ShiftController.getAllShifts);
    // Dropdown — open to all authenticated users (for roster assignment etc.)
    router.get("/dropdown", shift_controller_1.ShiftController.getShiftDropdown);
    // Get single shift
    router.get("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid shift ID",
            }),
        }),
    })), shift_controller_1.ShiftController.getShiftById);
    // Update shift
    router.put("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid shift ID",
            }),
        }),
    })), shift_controller_1.ShiftController.updateShift);
    // Toggle active status
    router.patch("/:id/status", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid shift ID",
            }),
        }),
        body: zod_1.z.object({
            isActive: zod_1.z.boolean(),
        }),
    })), shift_controller_1.ShiftController.toggleShiftStatus);
    // Delete shift
    router.delete("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid shift ID",
            }),
        }),
    })), shift_controller_1.ShiftController.deleteShift);
    return router;
}
