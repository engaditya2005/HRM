"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAuthenticateMiddleware = createAuthenticateMiddleware;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const mongoose_1 = require("mongoose");
const env_config_1 = require("../config/env.config");
const unauthorized_error_1 = require("../errors/unauthorized.error");
const cache_keys_1 = require("../cache/cache.keys");
const user_model_1 = __importDefault(require("@app/modules/user/user.model"));
const roles_constant_1 = require("../../shared/constants/roles.constant");
function createAuthenticateMiddleware(cache) {
    return async (req, _res, next) => {
        try {
            const authHeader = req.headers.authorization;
            if (!(authHeader === null || authHeader === void 0 ? void 0 : authHeader.startsWith("Bearer "))) {
                throw new unauthorized_error_1.UnauthorizedError("No authentication token provided");
            }
            const token = authHeader.split(" ")[1];
            if (!token) {
                throw new unauthorized_error_1.UnauthorizedError("Malformed authorization header");
            }
            let payload;
            try {
                payload = jsonwebtoken_1.default.verify(token, env_config_1.env.JWT_SECRET);
            }
            catch (err) {
                if (err instanceof jsonwebtoken_1.default.TokenExpiredError) {
                    throw new unauthorized_error_1.UnauthorizedError("Token has expired");
                }
                if (err instanceof jsonwebtoken_1.default.JsonWebTokenError) {
                    throw new unauthorized_error_1.UnauthorizedError("Invalid token");
                }
                throw err;
            }
            const cacheKey = cache_keys_1.CacheKeys.user.byId(payload.tenantId || "global", payload.userId);
            let user = await cache.get(cacheKey);
            if (!user) {
                user = await user_model_1.default.findOne({
                    _id: new mongoose_1.Types.ObjectId(payload.userId),
                    isActive: true,
                    isDeleted: false,
                })
                    .select("+permissions +accessibleDepartments +allDepartmentsAccess")
                    .lean()
                    .exec();
                if (!user) {
                    throw new unauthorized_error_1.UnauthorizedError("User account not found or deactivated");
                }
                await cache.set(cacheKey, user, 300);
            }
            if (user.passwordChangedAt &&
                new Date(user.passwordChangedAt).getTime() / 1000 > payload.iat) {
                throw new unauthorized_error_1.UnauthorizedError("Password was recently changed. Please log in again.");
            }
            const normalizedRole = (0, roles_constant_1.normalizeUserRole)(user.role);
            req.user = normalizedRole ? { ...user, role: normalizedRole } : user;
            next();
        }
        catch (err) {
            next(err);
        }
    };
}
