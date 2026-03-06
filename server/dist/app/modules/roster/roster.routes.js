"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const mongoose_1 = __importDefault(require("mongoose"));
const zod_1 = require("zod");
const roster_controller_1 = require("./roster.controller");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const router = (0, express_1.Router)();
router.use(jwtAuth_middleware_1.verifyToken);
router.post("/", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"), (0, jwtAuth_middleware_1.checkPermission)("ROSTER_CREATE"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    body: zod_1.z.object({
        employee: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid employee ID",
        }),
        shift: zod_1.z
            .string()
            .refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid shift ID",
        })
            .optional(),
        rosterDate: zod_1.z.string(),
        status: zod_1.z.enum(["Scheduled", "Week-Off", "On-Leave", "Holiday"]).optional(),
        notes: zod_1.z.string().max(300).optional(),
    }),
})), roster_controller_1.RosterController.createRoster);
router.post("/bulk", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"), (0, jwtAuth_middleware_1.checkPermission)("ROSTER_CREATE"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    body: zod_1.z.object({
        company: zod_1.z.string().optional(),
        employees: zod_1.z
            .array(zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid employee ID",
        }))
            .min(1),
        shift: zod_1.z
            .string()
            .refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid shift ID",
        })
            .optional(),
        fromDate: zod_1.z.string(),
        toDate: zod_1.z.string(),
        status: zod_1.z.enum(["Scheduled", "Week-Off", "On-Leave", "Holiday"]).optional(),
        notes: zod_1.z.string().max(300).optional(),
    }),
})), roster_controller_1.RosterController.bulkAssignRoster);
router.get("/", (0, jwtAuth_middleware_1.checkPermission)("ROSTER_VIEW"), roster_controller_1.RosterController.getAllRosters);
router.get("/employee/:id", (0, jwtAuth_middleware_1.checkPermission)("ROSTER_VIEW"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid employee ID",
        }),
    }),
})), roster_controller_1.RosterController.getEmployeeRoster);
router.get("/:id", (0, jwtAuth_middleware_1.checkPermission)("ROSTER_VIEW"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid roster ID",
        }),
    }),
})), roster_controller_1.RosterController.getRosterById);
router.put("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"), (0, jwtAuth_middleware_1.checkPermission)("ROSTER_UPDATE"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid roster ID",
        }),
    }),
})), roster_controller_1.RosterController.updateRoster);
router.patch("/:id/publish", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid roster ID",
        }),
    }),
    body: zod_1.z.object({
        isPublished: zod_1.z.boolean(),
    }),
})), roster_controller_1.RosterController.publishRoster);
router.delete("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, jwtAuth_middleware_1.checkPermission)("ROSTER_DELETE"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid roster ID",
        }),
    }),
})), roster_controller_1.RosterController.deleteRoster);
exports.default = router;
