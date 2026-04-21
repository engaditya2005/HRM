import express, { Express, Request, Response, NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import compression from "compression";

import { env } from "./config/env.config";
import { CacheService } from "./cache/cache.service";
import { requestLoggerMiddleware } from "./middleware/request-logger.middleware";
import { createRateLimiter } from "./middleware/rate-limiter.middleware";
import { globalErrorHandler } from "./middleware/error-handler.middleware";
import { NotFoundError } from "./errors/not-found.error";
import { ApiResponse } from "./utils/api-response.util";
import { createAppRoutes } from "../app/routes";
import { logger } from "./utils/logger.util";

export function createApp(cache: CacheService): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGINS as string[],
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
      exposedHeaders: ["X-Request-Id", "X-RateLimit-Limit", "X-RateLimit-Remaining"],
    })
  );

  app.use(compression());
  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));
  app.use(cookieParser());

  app.use(requestLoggerMiddleware);

  app.get("/api/health", (_req: Request, res: Response) => {
    ApiResponse.ok(res, {
      status: "healthy",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      memory: process.memoryUsage(),
    });
  });

  const rateLimiter = createRateLimiter(cache);

  app.use("/api", rateLimiter, createAppRoutes(cache));

  app.use((_req: Request, _res: Response, next: NextFunction) => {
    next(new NotFoundError("Route not found"));
  });

  app.use(globalErrorHandler);

  return app;
}