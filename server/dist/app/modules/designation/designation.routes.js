"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDesignationRoutes = createDesignationRoutes;
const express_1 = require("express");
const designation_controller_1 = require("./designation.controller");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
function createDesignationRoutes(_cache) {
    const router = (0, express_1.Router)();
    router.use(jwtAuth_middleware_1.verifyToken);
    // Create designation
    router.post("/", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN", "HR"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        body: zod_1.z.object({
            title: zod_1.z.string().min(2).max(100),
            code: zod_1.z.string().min(2).max(20),
            company: zod_1.z.string().optional(),
            branch: zod_1.z.string().optional(),
            department: zod_1.z.string().optional(),
            level: zod_1.z.number().min(1).max(10).optional(),
            description: zod_1.z.string().max(500).optional(),
        }),
    })), designation_controller_1.DesignationController.createDesignation);
    // Get all designations
    router.get("/", designation_controller_1.DesignationController.getAllDesignations);
    // Get designations dropdown
    router.get("/dropdown", designation_controller_1.DesignationController.getDesignationsDropdown);
    // Get count
    router.get("/count", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN"), designation_controller_1.DesignationController.countDesignations);
    // Get by ID
    router.get("/:id", (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid designation ID",
            }),
        }),
    })), designation_controller_1.DesignationController.getDesignationById);
    // Update designation
    router.put("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN", "HR"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid designation ID",
            }),
        }),
        body: zod_1.z.object({
            title: zod_1.z.string().min(2).max(100).optional(),
            code: zod_1.z.string().min(2).max(20).optional(),
            level: zod_1.z.number().min(1).max(10).optional(),
            description: zod_1.z.string().max(500).optional(),
            isActive: zod_1.z.boolean().optional(),
        }),
    })), designation_controller_1.DesignationController.updateDesignation);
    // Delete designation
    router.delete("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN", "HR"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid designation ID",
            }),
        }),
    })), designation_controller_1.DesignationController.deleteDesignation);
    return router;
}
