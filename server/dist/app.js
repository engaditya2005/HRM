"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const cache_service_1 = require("./core/cache/cache.service");
const routes_1 = require("./app/routes");
const AppError_1 = __importDefault(require("./app/errors/AppError"));
const app_error_1 = require("./core/errors/app.error");
const request_logger_middleware_1 = require("./core/middleware/request-logger.middleware");
const app = (0, express_1.default)();
const allowedOrigins = [
    "https://fligohr.in",
    "https://www.fligohr.in",
    "http://localhost:3000"
];
app.use((0, cors_1.default)({
    origin: function (origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        }
        else {
            console.log("CORS Blocked:", origin);
            callback(new Error("Not allowed by CORS"));
        }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
        "Content-Type",
        "Authorization",
        "Cache-Control",
        "Pragma",
    ],
}));
app.options(/.*/, (0, cors_1.default)());
app.use((0, cookie_parser_1.default)());
app.use(express_1.default.json({ limit: "10mb" }));
app.use(express_1.default.urlencoded({ extended: true, limit: "10mb" }));
app.use(request_logger_middleware_1.requestLoggerMiddleware);
app.get("/", (_req, res) => {
    res.json({
        success: true,
        message: "Welcome to HRM Admin Panel API 🚀",
        version: "1.0.0",
    });
});
const cache = new cache_service_1.CacheService((_a = process.env.REDIS_URL) !== null && _a !== void 0 ? _a : "redis://localhost:6379", 300);
app.use("/api", (0, routes_1.createAppRoutes)(cache));
app.use((_req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found",
    });
});
app.use((err, _req, res, _next) => {
    if (err instanceof AppError_1.default) {
        return res.status(err.statusCode).json({
            success: false,
            message: err.message,
        });
    }
    if (err instanceof app_error_1.AppError) {
        return res.status(err.statusCode).json({
            success: false,
            message: err.message,
        });
    }
    res.status(err.statusCode || 500).json({
        success: false,
        message: err.message || "Internal Server Error",
    });
});
exports.default = app;
