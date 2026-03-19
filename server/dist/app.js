"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const routes_1 = __importDefault(require("./app/routes"));
const AppError_1 = __importDefault(require("./app/errors/AppError"));
const app = (0, express_1.default)();
/* ============================= */
/*         MIDDLEWARE            */
/* ============================= */
// Request Logger
app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
        const duration = Date.now() - start;
        console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms`);
    });
    next();
});
// CORS Configuration
app.use((0, cors_1.default)({
    origin: function (origin, callback) {
        // Allow any origin
        callback(null, true);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
}));
// Cookie Parser
app.use((0, cookie_parser_1.default)());
// Body Parser
app.use(express_1.default.json({ limit: "10mb" }));
app.use(express_1.default.urlencoded({ extended: true, limit: "10mb" }));
/* ============================= */
/*          ROUTES               */
/* ============================= */
// Welcome Route
app.get("/", (_req, res) => {
    res.json({
        success: true,
        message: "Welcome to HRM Admin Panel API 🚀",
        version: "1.0.0",
        documentation: "/api/health",
    });
});
// API Routes
app.use("/api", routes_1.default);
/* ============================= */
/*       404 HANDLER             */
/* ============================= */
app.use((_req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found",
        error: "The requested endpoint does not exist",
    });
});
/* ============================= */
/*     GLOBAL ERROR HANDLER      */
/* ============================= */
app.use((err, _req, res, _next) => {
    // Log error for debugging
    console.error("Error:", err);
    // Handle AppError
    if (err instanceof AppError_1.default) {
        return res.status(err.statusCode).json({
            success: false,
            message: err.message,
            error: err.errorMessage,
        });
    }
    // Handle Mongoose Validation Error
    if (err.name === "ValidationError") {
        const messages = Object.values(err.errors).map((e) => e.message);
        return res.status(400).json({
            success: false,
            message: "Validation Error",
            errors: messages,
        });
    }
    // Handle Mongoose Duplicate Key Error
    if (err.code === 11000) {
        const field = Object.keys(err.keyPattern)[0];
        return res.status(400).json({
            success: false,
            message: "Duplicate Entry",
            error: `${field} already exists`,
        });
    }
    // Handle Mongoose CastError (Invalid ObjectId)
    if (err.name === "CastError") {
        return res.status(400).json({
            success: false,
            message: "Invalid ID",
            error: "The provided ID is not valid",
        });
    }
    // Handle JWT Errors
    if (err.name === "JsonWebTokenError") {
        return res.status(401).json({
            success: false,
            message: "Invalid Token",
            error: "Your session is invalid. Please login again.",
        });
    }
    if (err.name === "TokenExpiredError") {
        return res.status(401).json({
            success: false,
            message: "Token Expired",
            error: "Your session has expired. Please login again.",
        });
    }
    // Default Error Response
    const statusCode = err.statusCode || 500;
    const message = err.message || "Internal Server Error";
    res.status(statusCode).json({
        success: false,
        message,
        error: process.env.NODE_ENV === "development" ? err.stack : "Something went wrong",
    });
});
exports.default = app;
