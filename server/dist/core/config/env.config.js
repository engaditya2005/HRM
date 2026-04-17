"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const zod_1 = require("zod");
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
dotenv_1.default.config({ path: path_1.default.resolve(process.cwd(), ".env") });
const mongoUriSchema = zod_1.z.string().refine((value) => {
    if (!value)
        return false;
    if (value.startsWith("mongodb+srv://")) {
        try {
            const parsed = new URL(value);
            return Boolean(parsed.hostname);
        }
        catch {
            return false;
        }
    }
    if (!value.startsWith("mongodb://")) {
        return false;
    }
    const remainder = value.slice("mongodb://".length);
    const [authority] = remainder.split("/", 1);
    if (!authority)
        return false;
    const hosts = authority.includes("@")
        ? authority.split("@").pop()
        : authority;
    return Boolean(hosts && hosts.split(",").every((host) => host.trim().length > 0));
}, "Must be a valid MongoDB URI");
const envSchema = zod_1.z.object({
    NODE_ENV: zod_1.z
        .enum(["development", "staging", "production", "test"])
        .default("development"),
    PORT: zod_1.z
        .string()
        .transform(Number)
        .pipe(zod_1.z.number().int().positive())
        .default(5000),
    DATABASE_URL: mongoUriSchema,
    DATABASE_READ_URL: mongoUriSchema.optional(),
    REDIS_URL: zod_1.z
        .string()
        .url("REDIS_URL must be a valid Redis URI")
        .default("redis://localhost:6379"),
    JWT_SECRET: zod_1.z.string().min(32, "JWT_SECRET must be at least 32 chars"),
    JWT_REFRESH_SECRET: zod_1.z
        .string()
        .min(32, "JWT_REFRESH_SECRET must be at least 32 chars"),
    JWT_ACCESS_EXPIRY: zod_1.z.string().default("15m"),
    JWT_REFRESH_EXPIRY: zod_1.z.string().default("7d"),
    CORS_ORIGINS: zod_1.z
        .string()
        .default("http://localhost:3000")
        .transform((s) => s.split(",").map((o) => o.trim())),
    LOG_LEVEL: zod_1.z
        .enum(["fatal", "error", "warn", "info", "debug", "trace"])
        .default("info"),
    RATE_LIMIT_WINDOW_MS: zod_1.z
        .string()
        .transform(Number)
        .pipe(zod_1.z.number().positive())
        .default(900000),
    RATE_LIMIT_MAX: zod_1.z
        .string()
        .transform(Number)
        .pipe(zod_1.z.number().positive())
        .default(100),
});
function validateEnv() {
    const result = envSchema.safeParse(process.env);
    if (!result.success) {
        console.error("❌  Environment validation failed:");
        console.error(result.error.issues
            .map((i) => `   • ${i.path.join(".")}: ${i.message}`)
            .join("\n"));
        process.exit(1);
    }
    return Object.freeze(result.data);
}
exports.env = validateEnv();
