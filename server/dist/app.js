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
/* ============================= */
/*        CORS FIX (IMPORTANT)   */
/* ============================= */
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
    allowedHeaders: ["Content-Type", "Authorization"],
}));
// VERY IMPORTANT (Preflight fix)
// Express/path-to-regexp now rejects bare "*" patterns, so use regex catch-all.
app.options(/.*/, (0, cors_1.default)());
/* ============================= */
/*        OTHER MIDDLEWARE       */
/* ============================= */
app.use((0, cookie_parser_1.default)());
app.use(express_1.default.json({ limit: "10mb" }));
app.use(express_1.default.urlencoded({ extended: true, limit: "10mb" }));
/* ============================= */
/*          ROUTES               */
/* ============================= */
app.get("/", (_req, res) => {
    res.json({
        success: true,
        message: "Welcome to HRM Admin Panel API 🚀",
        version: "1.0.0",
    });
});
app.use("/api", routes_1.default);
/* ============================= */
/*       404 HANDLER             */
/* ============================= */
app.use((_req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found",
    });
});
/* ============================= */
/*     GLOBAL ERROR HANDLER      */
/* ============================= */
app.use((err, _req, res, _next) => {
    console.error("🔥 Error:", err);
    if (err instanceof AppError_1.default) {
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
