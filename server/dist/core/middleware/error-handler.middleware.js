"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.globalErrorHandler = globalErrorHandler;
const app_error_1 = require("../errors/app.error");
const validation_error_1 = require("../errors/validation.error");
const api_response_util_1 = require("../utils/api-response.util");
const logger_util_1 = require("../utils/logger.util");
const env_config_1 = require("../config/env.config");
function globalErrorHandler(err, req, res, _next) {
    var _a, _b, _c, _d;
    const logContext = {
        requestId: req.requestId,
        method: req.method,
        url: req.originalUrl,
        userId: (_b = (_a = req.tenantContext) === null || _a === void 0 ? void 0 : _a.userId) === null || _b === void 0 ? void 0 : _b.toString(),
        tenantId: (_d = (_c = req.tenantContext) === null || _c === void 0 ? void 0 : _c.tenantId) === null || _d === void 0 ? void 0 : _d.toString(),
        ip: req.ip,
    };
    if (err instanceof validation_error_1.ValidationError) {
        logger_util_1.logger.warn({ ...logContext, issues: err.issues }, "Validation failed");
        api_response_util_1.ApiResponse.error(res, 422, err.message, err.issues, err.code);
        return;
    }
    if (err instanceof app_error_1.AppError) {
        if (err.statusCode >= 500) {
            logger_util_1.logger.error({ ...logContext, err }, "Server error");
        }
        else {
            logger_util_1.logger.warn({ ...logContext, err }, "Client error");
        }
        api_response_util_1.ApiResponse.error(res, err.statusCode, err.message, undefined, err.code);
        return;
    }
    const legacyAppError = err;
    if (typeof legacyAppError.statusCode === "number") {
        const message = legacyAppError.errorMessage || legacyAppError.message;
        if (legacyAppError.statusCode >= 500) {
            logger_util_1.logger.error({ ...logContext, err }, "Server error");
        }
        else {
            logger_util_1.logger.warn({ ...logContext, err }, "Client error");
        }
        api_response_util_1.ApiResponse.error(res, legacyAppError.statusCode, message, undefined, legacyAppError.code || "APP_ERROR");
        return;
    }
    if (err.name === "CastError") {
        api_response_util_1.ApiResponse.error(res, 400, "Invalid ID format", undefined, "INVALID_ID");
        return;
    }
    if (err.name === "ValidationError") {
        const mongooseErr = err;
        const issues = Object.values(mongooseErr.errors || {}).map((e) => ({
            field: e.path,
            message: e.message,
        }));
        api_response_util_1.ApiResponse.error(res, 422, "Validation failed", issues, "VALIDATION_ERROR");
        return;
    }
    if (err.code === 11000) {
        const field = Object.keys(err.keyPattern || {})[0] || "unknown";
        api_response_util_1.ApiResponse.error(res, 409, `Duplicate value for '${field}'`, undefined, "DUPLICATE_KEY");
        return;
    }
    if (err.name === "JsonWebTokenError") {
        api_response_util_1.ApiResponse.error(res, 401, "Invalid token", undefined, "INVALID_TOKEN");
        return;
    }
    if (err.name === "TokenExpiredError") {
        api_response_util_1.ApiResponse.error(res, 401, "Token expired", undefined, "TOKEN_EXPIRED");
        return;
    }
    logger_util_1.logger.error({ ...logContext, err }, "Unhandled error");
    const message = env_config_1.env.NODE_ENV === "production"
        ? "An unexpected error occurred"
        : err.message;
    api_response_util_1.ApiResponse.error(res, 500, message, undefined, "INTERNAL_ERROR");
}
