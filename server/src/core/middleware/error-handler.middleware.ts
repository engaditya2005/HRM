import { Request, Response, NextFunction } from "express";
import { AppError } from "../errors/app.error";
import { ValidationError } from "../errors/validation.error";
import { ApiResponse } from "../utils/api-response.util";
import { logger } from "../utils/logger.util";
import { env } from "../config/env.config";

export function globalErrorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const logContext = {
    requestId: req.requestId,
    method: req.method,
    url: req.originalUrl,
    userId: req.tenantContext?.userId?.toString(),
    tenantId: req.tenantContext?.tenantId?.toString(),
    ip: req.ip,
  };

  if (err instanceof ValidationError) {
    logger.warn({ ...logContext, issues: err.issues }, "Validation failed");
    ApiResponse.error(res, 422, err.message, err.issues, err.code);
    return;
  }

  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error({ ...logContext, err }, "Server error");
    } else {
      logger.warn({ ...logContext, err }, "Client error");
    }

    ApiResponse.error(res, err.statusCode, err.message, undefined, err.code);
    return;
  }

  const legacyAppError = err as Error & {
    statusCode?: number;
    errorMessage?: string;
    code?: string;
    isOperational?: boolean;
  };

  if (typeof legacyAppError.statusCode === "number") {
    const message = legacyAppError.errorMessage || legacyAppError.message;

    if (legacyAppError.statusCode >= 500) {
      logger.error({ ...logContext, err }, "Server error");
    } else {
      logger.warn({ ...logContext, err }, "Client error");
    }

    ApiResponse.error(
      res,
      legacyAppError.statusCode,
      message,
      undefined,
      legacyAppError.code || "APP_ERROR"
    );
    return;
  }

  if (err.name === "CastError") {
    ApiResponse.error(res, 400, "Invalid ID format", undefined, "INVALID_ID");
    return;
  }

  if (err.name === "ValidationError") {
    const mongooseErr = err as any;
    const issues = Object.values(mongooseErr.errors || {}).map(
      (e: any) => ({
        field: e.path,
        message: e.message,
      })
    );
    ApiResponse.error(res, 422, "Validation failed", issues, "VALIDATION_ERROR");
    return;
  }

  if ((err as any).code === 11000) {
    const field = Object.keys((err as any).keyPattern || {})[0] || "unknown";
    ApiResponse.error(
      res,
      409,
      `Duplicate value for '${field}'`,
      undefined,
      "DUPLICATE_KEY"
    );
    return;
  }

  if (err.name === "JsonWebTokenError") {
    ApiResponse.error(res, 401, "Invalid token", undefined, "INVALID_TOKEN");
    return;
  }

  if (err.name === "TokenExpiredError") {
    ApiResponse.error(res, 401, "Token expired", undefined, "TOKEN_EXPIRED");
    return;
  }

  logger.error({ ...logContext, err }, "Unhandled error");

  const message =
    env.NODE_ENV === "production"
      ? "An unexpected error occurred"
      : err.message;

  ApiResponse.error(res, 500, message, undefined, "INTERNAL_ERROR");
}
