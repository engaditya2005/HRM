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
            var _a, _b, _c, _d, _e, _f;
            const adminRolePermissions = Array.isArray((_a = req.user.adminRole) === null || _a === void 0 ? void 0 : _a.permissions)
                ? req.user.adminRole.permissions
                : null;
            const directPermissions = Array.isArray(req.user.permissions) ? req.user.permissions : [];
            const effectivePermissions = adminRolePermissions
                ? [...new Set(adminRolePermissions)]
                : [...new Set(directPermissions)];
            return api_response_util_1.ApiResponse.ok(res, {
                id: req.user._id.toString(),
                name: req.user.name,
                email: req.user.email,
                role: req.user.role,
                roleLabel: ((_b = req.user.adminRole) === null || _b === void 0 ? void 0 : _b.name) || req.user.roleLabel,
                company: (_c = req.user.company) === null || _c === void 0 ? void 0 : _c.toString(),
                branch: (_d = req.user.branch) === null || _d === void 0 ? void 0 : _d.toString(),
                permissions: effectivePermissions,
                adminRole: req.user.adminRole
                    ? {
                        id: ((_f = (_e = req.user.adminRole._id) === null || _e === void 0 ? void 0 : _e.toString) === null || _f === void 0 ? void 0 : _f.call(_e)) || req.user.adminRole.id,
                        name: req.user.adminRole.name,
                        permissions: Array.isArray(req.user.adminRole.permissions)
                            ? req.user.adminRole.permissions
                            : [],
                    }
                    : null,
            });
        });
    }
}
exports.AuthController = AuthController;
