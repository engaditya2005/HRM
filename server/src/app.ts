import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";
import { CacheService } from "./core/cache/cache.service";
import { createAppRoutes } from "./app/routes";
import AppError from "./app/errors/AppError";
import { AppError as CoreAppError } from "./core/errors/app.error";
import { requestLoggerMiddleware } from "./core/middleware/request-logger.middleware";
import biometricRoutes from "./app/modules/biometric/biometric.routes";
import { r2ServeMiddleware } from "./app/utils/fileUploader";

const app = express();

const defaultOrigins = [
  "https://adihr.in",
  "https://www.adihr.in",
  "http://localhost:3000",
];

const envOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

function isOriginAllowed(origin: string): boolean {
  if (allowedOrigins.includes(origin)) return true;
  if (origin.endsWith(".vercel.app")) return true;
  return false;
}

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || isOriginAllowed(origin)) {
        callback(null, true);
      } else {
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
      "x-company-id",
      "X-Company-Id",
    ],
  })
);


app.options(/.*/, cors());

app.use(cookieParser());

app.use(requestLoggerMiddleware);

// ── eSSL Biometric machine push endpoint (NO auth required) ──
// Machine URL: http://YOUR_SERVER/iclock/cdata
// We use a custom text parser here because devices sometimes omit the Content-Type header
// or send inaccurate headers. We place it BEFORE global JSON parsers to prevent interference.
app.use(
  "/iclock",
  express.text({ type: () => true, limit: "10mb" }),
  biometricRoutes
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
// Also parse plain text (eSSL machine sends text/plain)
app.use(express.text({ type: "text/plain", limit: "10mb" }));

app.get("/", (_req: Request, res: Response) => {
  res.json({
    success: true,
    message: "Welcome to HRM Admin Panel API 🚀",
    version: "1.0.0",
  });
});

// ── Serve uploaded documents (static or R2 fallback redirect) ──────────────────
// Uploaded files are accessible at: /uploads/<companyId>/<employeeId>/<filename>
app.use("/uploads", r2ServeMiddleware);
app.use(
  "/uploads",
  express.static(path.join(process.cwd(), "uploads"), {
    dotfiles: "deny",
    index: false,
    // Cache uploaded files for 1 day
    maxAge: "1d",
  })
);

const cache = new CacheService(process.env.REDIS_URL ?? "redis://localhost:6379", 300);
app.use("/api", createAppRoutes(cache));

app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.errorMessage || err.message,
    });
  }

  if (err instanceof CoreAppError) {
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

export default app;
