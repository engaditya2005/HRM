import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import router from "./app/routes";
import AppError from "./app/errors/AppError";

const app = express();

/* ============================= */
/*         MIDDLEWARE            */
/* ============================= */

// Request Logger
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    console.log(
      `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} - ${duration}ms`
    );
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

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        console.log("CORS Blocked:", origin);
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// VERY IMPORTANT (Preflight fix)
// Express/path-to-regexp now rejects bare "*" patterns, so use regex catch-all.
app.options(/.*/, cors());

/* ============================= */
/*        OTHER MIDDLEWARE       */
/* ============================= */

app.use(cookieParser());

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

/* ============================= */
/*          ROUTES               */
/* ============================= */

app.get("/", (_req: Request, res: Response) => {
  res.json({
    success: true,
    message: "Welcome to HRM Admin Panel API 🚀",
    version: "1.0.0",
  });
});

app.use("/api", router);

/* ============================= */
/*       404 HANDLER             */
/* ============================= */

app.use((_req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

/* ============================= */
/*     GLOBAL ERROR HANDLER      */
/* ============================= */

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error("🔥 Error:", err);

  if (err instanceof AppError) {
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
