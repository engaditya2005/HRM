
import { env } from "./env.config";

const parsedOrigins: string[] = Array.isArray(env.CORS_ORIGINS)
  ? env.CORS_ORIGINS
  : typeof env.CORS_ORIGINS === "string"
    ? (env.CORS_ORIGINS as string).split(",").map((item: string) => item.trim()).filter(Boolean)
    : ["http://localhost:3000"];

export const corsConfig = {
  origin: (
    origin: string | undefined,
    callback: (err: Error | null, allow?: boolean) => void
  ) => {
    if (!origin) {
      return callback(null, true);
    }

    if (parsedOrigins.includes(origin)) {
      return callback(null, true);
    }

    if (env.NODE_ENV === "development") {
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
    "x-company-id",
    "X-Company-Id",
  ],
  exposedHeaders: [
    "X-Request-Id",
    "X-RateLimit-Limit",
    "X-RateLimit-Remaining",
  ],
  maxAge: 86400,
};