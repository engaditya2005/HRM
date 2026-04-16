"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const helmet_1 = __importDefault(require("helmet"));
const compression_1 = __importDefault(require("compression"));
const env_config_1 = require("./config/env.config");
const request_logger_middleware_1 = require("./middleware/request-logger.middleware");
const rate_limiter_middleware_1 = require("./middleware/rate-limiter.middleware");
const error_handler_middleware_1 = require("./middleware/error-handler.middleware");
const not_found_error_1 = require("./errors/not-found.error");
const api_response_util_1 = require("./utils/api-response.util");
const routes_1 = require("../app/routes");
function createApp(cache) {
    const app = (0, express_1.default)();
    app.use((0, helmet_1.default)());
    app.use((0, cors_1.default)({
        origin: env_config_1.env.CORS_ORIGINS,
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
        exposedHeaders: ["X-Request-Id", "X-RateLimit-Limit", "X-RateLimit-Remaining"],
    }));
    app.use((0, compression_1.default)());
    app.use(express_1.default.json({ limit: "10mb" }));
    app.use(express_1.default.urlencoded({ extended: true, limit: "10mb" }));
    app.use((0, cookie_parser_1.default)());
    app.use(request_logger_middleware_1.requestLoggerMiddleware);
    app.get("/api/health", (_req, res) => {
        api_response_util_1.ApiResponse.ok(res, {
            status: "healthy",
            timestamp: new Date().toISOString(),
            uptime: process.uptime(),
            memory: process.memoryUsage(),
        });
    });
    const rateLimiter = (0, rate_limiter_middleware_1.createRateLimiter)(cache);
    app.use("/api", rateLimiter, (0, routes_1.createAppRoutes)(cache));
    app.use((_req, _res, next) => {
        next(new not_found_error_1.NotFoundError("Route not found"));
    });
    app.use(error_handler_middleware_1.globalErrorHandler);
    return app;
}
