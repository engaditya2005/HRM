"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requestLoggerMiddleware = requestLoggerMiddleware;
const uuid_1 = require("uuid");
const logger_util_1 = require("../utils/logger.util");
function requestLoggerMiddleware(req, res, next) {
    req.requestId =
        req.headers["x-request-id"] || (0, uuid_1.v4)();
    res.setHeader("X-Request-Id", req.requestId);
    const startTime = Date.now();
    res.on("finish", () => {
        var _a, _b, _c, _d;
        const duration = Date.now() - startTime;
        const logData = {
            requestId: req.requestId,
            method: req.method,
            url: req.originalUrl,
            statusCode: res.statusCode,
            duration: `${duration}ms`,
            ip: req.ip,
            userAgent: req.get("User-Agent"),
            tenantId: (_b = (_a = req.tenantContext) === null || _a === void 0 ? void 0 : _a.tenantId) === null || _b === void 0 ? void 0 : _b.toString(),
            userId: (_d = (_c = req.tenantContext) === null || _c === void 0 ? void 0 : _c.userId) === null || _d === void 0 ? void 0 : _d.toString(),
        };
        if (res.statusCode >= 500) {
            logger_util_1.logger.error(logData, "Request failed");
        }
        else if (res.statusCode >= 400) {
            logger_util_1.logger.warn(logData, "Client error");
        }
        else {
            logger_util_1.logger.info(logData, "Request completed");
        }
    });
    next();
}
