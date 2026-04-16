"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createUserRoutes = createUserRoutes;
const express_1 = __importDefault(require("express"));
const user_controller_1 = require("./user.controller");
const user_validation_1 = require("./user.validation");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const zod_1 = require("zod");
function createUserRoutes(_cache) {
    const router = express_1.default.Router();
    router.use(jwtAuth_middleware_1.verifyToken);
    // Create user
    router.post('/', (0, jwtAuth_middleware_1.authorizeRoles)('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN'), (0, auth_middleware_1.validateRequest)(user_validation_1.UserValidationsHRM.createUserValidationSchema), user_controller_1.UserController.createUser);
    // Get users
    router.get('/', (0, jwtAuth_middleware_1.authorizeRoles)('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'BRANCH_ADMIN', 'HR'), (0, auth_middleware_1.validateRequest)(user_validation_1.UserValidationsHRM.paginationValidationSchema), user_controller_1.UserController.getUserList);
    // Count users
    router.get('/count', (0, jwtAuth_middleware_1.authorizeRoles)('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'BRANCH_ADMIN', 'HR'), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        query: zod_1.z.object({
            role: zod_1.z.string().optional(),
        }),
    })), user_controller_1.UserController.countUsers);
    // Get user by ID
    router.get('/:id', (0, jwtAuth_middleware_1.authorizeRoles)('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'BRANCH_ADMIN', 'HR'), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().min(1, 'User ID is required'),
        }),
    })), user_controller_1.UserController.getUserById);
    // Update user
    router.put('/:id', (0, jwtAuth_middleware_1.authorizeRoles)('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'BRANCH_ADMIN', 'HR'), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().min(1, 'User ID is required'),
        }),
        body: user_validation_1.UserValidationsHRM.updateUserProfileValidationSchema.shape.body,
    })), user_controller_1.UserController.updateUser);
    // Reset user password
    router.put('/:id/reset-password', (0, jwtAuth_middleware_1.authorizeRoles)('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'BRANCH_ADMIN', 'HR'), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().min(1, 'User ID is required'),
        }),
        body: zod_1.z
            .object({
            password: zod_1.z.string().min(6, 'Password must be at least 6 characters').max(100),
            confirmPassword: zod_1.z.string().min(6, 'Confirm password must be at least 6 characters').max(100),
        })
            .refine((data) => data.password === data.confirmPassword, { message: "Passwords don't match" }),
    })), user_controller_1.UserController.resetUserPassword);
    // Delete user
    router.delete('/:id', (0, jwtAuth_middleware_1.authorizeRoles)('SUPER_ADMIN', 'ADMIN', 'JUNIOR_ADMIN', 'BRANCH_ADMIN', 'HR'), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().min(1, 'User ID is required'),
        }),
    })), user_controller_1.UserController.deleteUser);
    return router;
}
