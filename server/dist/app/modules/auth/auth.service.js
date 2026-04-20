"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const crypto_1 = __importDefault(require("crypto"));
const env_config_1 = require("core/config/env.config");
const user_model_1 = __importDefault(require("../user/user.model"));
const cache_keys_1 = require("core/cache/cache.keys");
const unauthorized_error_1 = require("core/errors/unauthorized.error");
const conflict_error_1 = require("core/errors/conflict.error");
const forbidden_error_1 = require("core/errors/forbidden.error");
const not_found_error_1 = require("core/errors/not-found.error");
const logger_util_1 = require("core/utils/logger.util");
const roles_constant_1 = require("shared/constants/roles.constant");
function mergePermissions(user) {
    var _a;
    const rolePermissions = Array.isArray((_a = user.adminRole) === null || _a === void 0 ? void 0 : _a.permissions)
        ? user.adminRole.permissions
        : null;
    const directPermissions = Array.isArray(user.permissions)
        ? user.permissions
        : [];
    // Custom admin roles should only inherit the template permissions that were selected for the role.
    if (rolePermissions) {
        return [...new Set(rolePermissions)];
    }
    return [...new Set(directPermissions)];
}
class AuthService {
    constructor(cache) {
        this.cache = cache;
    }
    async login(input, ip) {
        var _a;
        const user = await user_model_1.default.findByEmailForAuth(input.email);
        if (!user) {
            throw new unauthorized_error_1.UnauthorizedError("Invalid email or password");
        }
        if (user.isLocked()) {
            throw new forbidden_error_1.ForbiddenError("Account is temporarily locked due to too many failed login attempts. Please try again later.");
        }
        const isPasswordValid = await user.comparePassword(input.password);
        if (!isPasswordValid) {
            await user.incrementLoginAttempts();
            throw new unauthorized_error_1.UnauthorizedError("Invalid email or password");
        }
        if (user.failedLoginAttempts > 0) {
            await user.resetLoginAttempts();
        }
        const tokens = this.generateTokens(user);
        const refreshHash = this.hashToken(tokens.refreshToken);
        await user_model_1.default.findByIdAndUpdate(user._id, {
            refreshTokenHash: refreshHash,
            lastLoginAt: new Date(),
            lastLoginIp: ip,
        });
        const tenantKey = ((_a = user.company) === null || _a === void 0 ? void 0 : _a.toString()) || "global";
        await this.cache.del(cache_keys_1.CacheKeys.user.byId(tenantKey, user._id.toString()));
        logger_util_1.logger.info({
            userId: user._id.toString(),
            role: user.role,
            ip,
        }, "User logged in");
        return this.buildAuthResponse(user, tokens);
    }
    async refreshTokens(refreshToken) {
        let payload;
        try {
            payload = jsonwebtoken_1.default.verify(refreshToken, env_config_1.env.JWT_REFRESH_SECRET);
        }
        catch {
            throw new unauthorized_error_1.UnauthorizedError("Invalid or expired refresh token");
        }
        const user = await user_model_1.default.findById(payload.userId)
            .select("+refreshTokenHash")
            .populate("adminRole", "name permissions isActive")
            .exec();
        if (!user || !user.isActive || user.isDeleted) {
            throw new unauthorized_error_1.UnauthorizedError("User not found or deactivated");
        }
        const incomingHash = this.hashToken(refreshToken);
        if (user.refreshTokenHash !== incomingHash) {
            logger_util_1.logger.warn({ userId: user._id.toString() }, "Refresh token mismatch — possible token theft");
            await user_model_1.default.findByIdAndUpdate(user._id, {
                $unset: { refreshTokenHash: 1 },
            });
            throw new unauthorized_error_1.UnauthorizedError("Refresh token has been revoked");
        }
        const newTokens = this.generateTokens(user);
        const newRefreshHash = this.hashToken(newTokens.refreshToken);
        await user_model_1.default.findByIdAndUpdate(user._id, {
            refreshTokenHash: newRefreshHash,
        });
        return newTokens;
    }
    async logout(userId) {
        var _a;
        const user = await user_model_1.default.findByIdAndUpdate(userId, { $unset: { refreshTokenHash: 1 } }, { new: false })
            .select("company")
            .lean()
            .exec();
        if (user) {
            const tenantKey = ((_a = user.company) === null || _a === void 0 ? void 0 : _a.toString()) || "global";
            await this.cache.del(cache_keys_1.CacheKeys.user.byId(tenantKey, userId));
        }
        logger_util_1.logger.info({ userId }, "User logged out");
    }
    async switchUser(ctx, targetUserId) {
        var _a, _b;
        if (ctx.role !== roles_constant_1.USER_ROLES.SUPER_ADMIN &&
            ctx.role !== roles_constant_1.USER_ROLES.ADMIN) {
            throw new forbidden_error_1.ForbiddenError("Only admins can switch users");
        }
        const targetUser = await user_model_1.default.findById(targetUserId)
            .select("+permissions")
            .populate("adminRole", "name permissions isActive")
            .exec();
        if (!targetUser || !targetUser.isActive || targetUser.isDeleted) {
            throw new not_found_error_1.NotFoundError("Target user not found");
        }
        if (ctx.role === roles_constant_1.USER_ROLES.ADMIN &&
            ctx.tenantId &&
            !targetUser.isTenantMember(ctx.tenantId)) {
            throw new forbidden_error_1.ForbiddenError("Cannot impersonate users outside your company");
        }
        const targetRole = this.resolveUserRole(targetUser.role, "Target user has an invalid role");
        if ((0, roles_constant_1.isHigherRole)(targetRole, ctx.role)) {
            throw new forbidden_error_1.ForbiddenError("Cannot impersonate a user with higher privileges");
        }
        const tokenPayload = {
            userId: targetUser._id.toString(),
            role: targetRole,
            tenantId: (_a = targetUser.company) === null || _a === void 0 ? void 0 : _a.toString(),
            branchId: (_b = targetUser.branch) === null || _b === void 0 ? void 0 : _b.toString(),
        };
        const accessToken = jsonwebtoken_1.default.sign(tokenPayload, env_config_1.env.JWT_SECRET, {
            expiresIn: "30m",
        });
        const tokens = {
            accessToken,
            refreshToken: "",
            expiresIn: "30m",
        };
        logger_util_1.logger.warn({
            impersonator: ctx.userId.toString(),
            target: targetUserId,
            targetRole,
        }, "User impersonation started");
        return this.buildAuthResponse(targetUser, tokens);
    }
    generateTokens(user) {
        var _a, _b;
        const normalizedRole = this.resolveUserRole(user.role, "User role is invalid for token generation");
        const payload = {
            userId: user._id.toString(),
            role: normalizedRole,
            tenantId: (_a = user.company) === null || _a === void 0 ? void 0 : _a.toString(),
            branchId: (_b = user.branch) === null || _b === void 0 ? void 0 : _b.toString(),
        };
        const accessToken = jsonwebtoken_1.default.sign(payload, env_config_1.env.JWT_SECRET, {
            expiresIn: env_config_1.env.JWT_ACCESS_EXPIRY,
        });
        const refreshToken = jsonwebtoken_1.default.sign(payload, env_config_1.env.JWT_REFRESH_SECRET, {
            expiresIn: env_config_1.env.JWT_REFRESH_EXPIRY,
        });
        return {
            accessToken,
            refreshToken,
            expiresIn: env_config_1.env.JWT_ACCESS_EXPIRY,
        };
    }
    hashToken(token) {
        return crypto_1.default.createHash("sha256").update(token).digest("hex");
    }
    buildAuthResponse(user, tokens) {
        var _a, _b, _c, _d, _e;
        const normalizedRole = this.resolveUserRole(user.role, "User role is invalid in auth response");
        return {
            user: {
                id: user._id.toString(),
                name: user.name,
                email: user.email,
                role: normalizedRole,
                roleLabel: (_a = user.adminRole) === null || _a === void 0 ? void 0 : _a.name,
                company: (_b = user.company) === null || _b === void 0 ? void 0 : _b.toString(),
                branch: (_c = user.branch) === null || _c === void 0 ? void 0 : _c.toString(),
                permissions: mergePermissions(user),
                adminRole: user.adminRole
                    ? {
                        id: ((_e = (_d = user.adminRole._id) === null || _d === void 0 ? void 0 : _d.toString) === null || _e === void 0 ? void 0 : _e.call(_d)) || user.adminRole.id,
                        name: user.adminRole.name,
                        permissions: Array.isArray(user.adminRole.permissions)
                            ? user.adminRole.permissions
                            : [],
                    }
                    : null,
            },
            tokens,
        };
    }
    resolveUserRole(role, errorMessage) {
        const normalizedRole = (0, roles_constant_1.normalizeUserRole)(role);
        if (!normalizedRole) {
            throw new conflict_error_1.ConflictError(errorMessage);
        }
        return normalizedRole;
    }
}
exports.AuthService = AuthService;
