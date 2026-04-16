"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createBranchRoutes = createBranchRoutes;
const express_1 = require("express");
const branch_controller_1 = require("./branch.controller");
const branch_validation_1 = require("./branch.validation");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
function createBranchRoutes(_cache) {
    const router = (0, express_1.Router)();
    router.use(jwtAuth_middleware_1.verifyToken);
    // Create branch - SUPER_ADMIN, ADMIN
    router.post("/", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, auth_middleware_1.validateRequest)(branch_validation_1.BranchValidations.createBranchValidationSchema), branch_controller_1.BranchController.createBranch);
    // Get all branches
    router.get("/", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"), branch_controller_1.BranchController.getAllBranches);
    // Get branches count
    router.get("/count", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), branch_controller_1.BranchController.countBranches);
    // Get branches dropdown
    router.get("/dropdown", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"), branch_controller_1.BranchController.getBranchesByCompany);
    // Get branch by ID
    router.get("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid branch ID",
            }),
        }),
    })), branch_controller_1.BranchController.getBranchById);
    // Update branch - SUPER_ADMIN, ADMIN
    router.put("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, auth_middleware_1.validateRequest)(branch_validation_1.BranchValidations.updateBranchValidationSchema), branch_controller_1.BranchController.updateBranch);
    // Delete branch - SUPER_ADMIN, ADMIN
    router.delete("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid branch ID",
            }),
        }),
    })), branch_controller_1.BranchController.deleteBranch);
    // Toggle branch status - SUPER_ADMIN, ADMIN
    router.patch("/:id/status", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, auth_middleware_1.validateRequest)(branch_validation_1.BranchValidations.toggleBranchStatusValidationSchema), branch_controller_1.BranchController.toggleBranchStatus);
    return router;
}
