"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createRateLimiter = createRateLimiter;
const env_config_1 = require("../config/env.config");
const app_error_1 = require("../errors/app.error");
function createRateLimiter(cache) {
    const windowMs = Number(env_config_1.env.RATE_LIMIT_WINDOW_MS);
    const maxRequests = Number(env_config_1.env.RATE_LIMIT_MAX);
    return async (req, res, next) => {
        var _a, _b;
        try {
            const tenantId = ((_b = (_a = req.tenantContext) === null || _a === void 0 ? void 0 : _a.tenantId) === null || _b === void 0 ? void 0 : _b.toString()) || "anon";
            const identifier = req.ip || "unknown";
            const key = `ratelimit:${tenantId}:${identifier}`;
            const current = await cache.get(key);
            const count = current !== null && current !== void 0 ? current : 0;
            if (count >= maxRequests) {
                res.setHeader("Retry-After", Math.ceil(windowMs / 1000));
                throw new app_error_1.AppError("Too many requests. Please try again later.", 429, "RATE_LIMIT_EXCEEDED");
            }
            await cache.set(key, count + 1, Math.ceil(windowMs / 1000));
            res.setHeader("X-RateLimit-Limit", maxRequests);
            res.setHeader("X-RateLimit-Remaining", maxRequests - count - 1);
            next();
        }
        catch (err) {
            next(err);
        }
    };
}
