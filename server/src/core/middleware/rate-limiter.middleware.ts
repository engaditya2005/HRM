import { Request, Response, NextFunction } from "express";
import { CacheService } from "../cache/cache.service";
import { env } from "../config/env.config";
import { AppError } from "../errors/app.error";

export function createRateLimiter(cache: CacheService) {
  const windowMs = Number(env.RATE_LIMIT_WINDOW_MS);
  const maxRequests = Number(env.RATE_LIMIT_MAX);

  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const tenantId = req.tenantContext?.tenantId?.toString() || "anon";
      const identifier = req.ip || "unknown";
      const key = `ratelimit:${tenantId}:${identifier}`;

      const current = await cache.get<number>(key);
      const count = current ?? 0;

      if (count >= maxRequests) {
        res.setHeader("Retry-After", Math.ceil(windowMs / 1000));
        throw new AppError(
          "Too many requests. Please try again later.",
          429,
          "RATE_LIMIT_EXCEEDED"
        );
      }
      
      await cache.set(key, count + 1, Math.ceil(windowMs / 1000));

      res.setHeader("X-RateLimit-Limit", maxRequests);
      res.setHeader("X-RateLimit-Remaining", maxRequests - count - 1);

      next();
    } catch (err) {
      next(err);
    }
  };
}