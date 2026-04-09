"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_controller_1 = require("./auth.controller");
const auth_validation_1 = require("./auth.validation");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
const user_model_1 = __importDefault(require("../user/user.model"));
const router = (0, express_1.Router)();
router.get("/check", (_req, res) => res.send("Auth API working"));
// DEBUG route: keep only for dev environments.
router.get("/debug/users", async (_req, res) => {
    try {
        const users = await user_model_1.default.find({})
            .select("name email role isActive isDeleted")
            .lean();
        res.json({
            success: true,
            count: users.length,
            users,
        });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});
router.post("/login", (0, auth_middleware_1.validateRequest)(auth_validation_1.loginValidationSchema), auth_controller_1.AuthController.login);
router.post("/refresh-token", (0, auth_middleware_1.validateRequest)(auth_validation_1.refreshTokenValidationSchema), auth_controller_1.AuthController.refreshToken);
router.get("/me", jwtAuth_middleware_1.verifyToken, auth_controller_1.AuthController.getMe);
router.post("/change-password", jwtAuth_middleware_1.verifyToken, (0, auth_middleware_1.validateRequest)(auth_validation_1.changePasswordValidationSchema), auth_controller_1.AuthController.changePassword);
router.post("/logout", jwtAuth_middleware_1.verifyToken, auth_controller_1.AuthController.logout);
router.post("/switch-user/:userId", jwtAuth_middleware_1.verifyToken, (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), auth_controller_1.AuthController.switchUser);
router.post("/switch-back", jwtAuth_middleware_1.verifyToken, auth_controller_1.AuthController.switchBack);
exports.default = router;
