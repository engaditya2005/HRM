"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.corsConfig = void 0;
const env_config_1 = require("./env.config");
const parsedOrigins = Array.isArray(env_config_1.env.CORS_ORIGINS)
    ? env_config_1.env.CORS_ORIGINS
    : typeof env_config_1.env.CORS_ORIGINS === "string"
        ? env_config_1.env.CORS_ORIGINS.split(",").map((item) => item.trim()).filter(Boolean)
        : ["http://localhost:3000"];
exports.corsConfig = {
    origin: (origin, callback) => {
        if (!origin) {
            return callback(null, true);
        }
        if (parsedOrigins.includes(origin)) {
            return callback(null, true);
        }
        if (env_config_1.env.NODE_ENV === "development") {
            return callback(null, true);
        }
        callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-Request-Id",
        "X-Requested-With",
    ],
    exposedHeaders: [
        "X-Request-Id",
        "X-RateLimit-Limit",
        "X-RateLimit-Remaining",
    ],
    maxAge: 86400,
};
