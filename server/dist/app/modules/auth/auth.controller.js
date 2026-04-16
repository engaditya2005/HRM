"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const api_response_util_1 = require("core/utils/api-response.util");
const async_handler_middleware_1 = require("core/middleware/async-handler.middleware");
class AuthController {
    constructor(authService) {
        this.authService = authService;
        this.login = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            const result = await this.authService.login(req.body, req.ip || "unknown");
            res.cookie("refreshToken", result.tokens.refreshToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "strict",
                maxAge: 7 * 24 * 60 * 60 * 1000,
                path: "/api/auth/refresh",
            });
            return api_response_util_1.ApiResponse.ok(res, result, "Login successful");
        });
        this.refresh = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            var _a;
            const refreshToken = req.body.refreshToken || ((_a = req.cookies) === null || _a === void 0 ? void 0 : _a.refreshToken);
            const tokens = await this.authService.refreshTokens(refreshToken);
            res.cookie("refreshToken", tokens.refreshToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "strict",
                maxAge: 7 * 24 * 60 * 60 * 1000,
                path: "/api/auth/refresh",
            });
            return api_response_util_1.ApiResponse.ok(res, tokens, "Tokens refreshed");
        });
        this.logout = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            await this.authService.logout(req.user._id.toString());
            res.clearCookie("refreshToken", { path: "/api/auth/refresh" });
            return api_response_util_1.ApiResponse.ok(res, null, "Logged out successfully");
        });
        this.switchUser = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            const result = await this.authService.switchUser(req.tenantContext, req.body.targetUserId);
            return api_response_util_1.ApiResponse.ok(res, result, "Switched to user successfully");
        });
        this.me = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            var _a, _b;
            return api_response_util_1.ApiResponse.ok(res, {
                id: req.user._id.toString(),
                name: req.user.name,
                email: req.user.email,
                role: req.user.role,
                company: (_a = req.user.company) === null || _a === void 0 ? void 0 : _a.toString(),
                branch: (_b = req.user.branch) === null || _b === void 0 ? void 0 : _b.toString(),
                permissions: req.user.permissions || [],
            });
        });
    }
}
exports.AuthController = AuthController;
