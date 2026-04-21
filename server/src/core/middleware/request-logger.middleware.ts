import { Request, Response, NextFunction } from "express";
import { v4 as uuidv4 } from "uuid";
import { logger } from "../utils/logger.util";

export function requestLoggerMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  req.requestId =
    (req.headers["x-request-id"] as string) || uuidv4();
  res.setHeader("X-Request-Id", req.requestId);

  const startTime = Date.now();

  res.on("finish", () => {
    const duration = Date.now() - startTime;

    const logData = {
      requestId: req.requestId,
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip,
      userAgent: req.get("User-Agent"),
      tenantId: req.tenantContext?.tenantId?.toString(),
      userId: req.tenantContext?.userId?.toString(),
    };

    if (res.statusCode >= 500) {
      logger.error(logData, "Request failed");
    } else if (res.statusCode >= 400) {
      logger.warn(logData, "Client error");
    } else {
      logger.info(logData, "Request completed");
    }
  });

  next();
}