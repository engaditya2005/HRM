import { z } from "zod";
import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const mongoUriSchema = z.string().refine((value) => {
  if (!value) return false;

  if (value.startsWith("mongodb+srv://")) {
    try {
      const parsed = new URL(value);
      return Boolean(parsed.hostname);
    } catch {
      return false;
    }
  }

  if (!value.startsWith("mongodb://")) {
    return false;
  }

  const remainder = value.slice("mongodb://".length);
  const [authority] = remainder.split("/", 1);
  if (!authority) return false;

  const hosts = authority.includes("@")
    ? authority.split("@").pop()
    : authority;

  return Boolean(hosts && hosts.split(",").every((host) => host.trim().length > 0));
}, "Must be a valid MongoDB URI");

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "staging", "production", "test"])
    .default("development"),
  PORT: z
    .string()
    .transform(Number)
    .pipe(z.number().int().positive())
    .default(5000),
  DATABASE_URL: mongoUriSchema,
  DATABASE_READ_URL: mongoUriSchema.optional(),

  REDIS_URL: z
    .string()
    .url("REDIS_URL must be a valid Redis URI")
    .default("redis://localhost:6379"),

  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 chars"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, "JWT_REFRESH_SECRET must be at least 32 chars"),
  JWT_ACCESS_EXPIRY: z.string().default("15m"),
  JWT_REFRESH_EXPIRY: z.string().default("7d"),

  CORS_ORIGINS: z
    .string()
    .default("http://localhost:3000")
    .transform((s) => s.split(",").map((o) => o.trim())),

  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace"])
    .default("info"),

  RATE_LIMIT_WINDOW_MS: z
    .string()
    .transform(Number)
    .pipe(z.number().positive())
    .default(900000),

  RATE_LIMIT_MAX: z
    .string()
    .transform(Number)
    .pipe(z.number().positive())
    .default(100),
});

export type EnvConfig = z.infer<typeof envSchema>;

function validateEnv(): EnvConfig {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    console.error("❌  Environment validation failed:");
    console.error(
      result.error.issues
        .map((i) => `   • ${i.path.join(".")}: ${i.message}`)
        .join("\n")
    );
    process.exit(1);
  }

  return Object.freeze(result.data);
}

export const env: Readonly<EnvConfig> = validateEnv();
