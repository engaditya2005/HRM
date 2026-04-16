"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDepartmentRoutes = createDepartmentRoutes;
const express_1 = require("express");
const department_controller_1 = require("./department.controller");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
function createDepartmentRoutes(_cache) {
    const router = (0, express_1.Router)();
    router.use(jwtAuth_middleware_1.verifyToken);
    // Create department
    router.post("/", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN", "HR"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        body: zod_1.z.object({
            name: zod_1.z.string().min(2).max(100),
            code: zod_1.z.string().min(2).max(20),
            company: zod_1.z.string().optional(),
            branch: zod_1.z.string().optional(),
            description: zod_1.z.string().max(500).optional(),
        }),
    })), department_controller_1.DepartmentController.createDepartment);
    // Get all departments
    router.get("/", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN", "HR"), department_controller_1.DepartmentController.getAllDepartments);
    // Get departments dropdown
    router.get("/dropdown", department_controller_1.DepartmentController.getDepartmentsDropdown);
    // Get count
    router.get("/count", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN"), department_controller_1.DepartmentController.countDepartments);
    // Get by ID
    router.get("/:id", (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid department ID",
            }),
        }),
    })), department_controller_1.DepartmentController.getDepartmentById);
    // Update department
    router.put("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN", "HR"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid department ID",
            }),
        }),
        body: zod_1.z.object({
            name: zod_1.z.string().min(2).max(100).optional(),
            code: zod_1.z.string().min(2).max(20).optional(),
            description: zod_1.z.string().max(500).optional(),
            isActive: zod_1.z.boolean().optional(),
        }),
    })), department_controller_1.DepartmentController.updateDepartment);
    // Delete department
    router.delete("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN", "HR"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid department ID",
            }),
        }),
    })), department_controller_1.DepartmentController.deleteDepartment);
    return router;
}
