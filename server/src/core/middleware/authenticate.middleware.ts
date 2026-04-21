import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { env } from "../config/env.config";
import { UnauthorizedError } from "../errors/unauthorized.error";
import { CacheService } from "../cache/cache.service";
import { CacheKeys } from "../cache/cache.keys";
import { logger } from "../utils/logger.util";
import User from "@app/modules/user/user.model";
import { normalizeUserRole } from "../../shared/constants/roles.constant";

function mergeAdminPermissions(user: any) {
  const rolePermissions = Array.isArray(user?.adminRole?.permissions)
    ? user.adminRole.permissions
    : null;
  const directPermissions = Array.isArray(user?.permissions) ? user.permissions : [];

  if (rolePermissions) {
    return [...new Set(rolePermissions)];
  }

  return [...new Set(directPermissions)];
}

function resolveEffectiveRole(user: any) {
  const normalizedRole = normalizeUserRole(user?.role);
  if (user?.adminRole && normalizedRole !== "SUPER_ADMIN") {
    return "ADMIN";
  }
  return normalizedRole ?? user?.role;
}

interface JwtPayload {
  userId: string;
  role: string;
  tenantId?: string;
  iat: number;
  exp: number;
}

export function createAuthenticateMiddleware(cache: CacheService) {
  return async (
    req: Request,
    _res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith("Bearer ")) {
        throw new UnauthorizedError("No authentication token provided");
      }

      const token = authHeader.split(" ")[1];
      if (!token) {
        throw new UnauthorizedError("Malformed authorization header");
      }

      let payload: JwtPayload;
      try {
        payload = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
      } catch (err) {
        if (err instanceof jwt.TokenExpiredError) {
          throw new UnauthorizedError("Token has expired");
        }
        if (err instanceof jwt.JsonWebTokenError) {
          throw new UnauthorizedError("Invalid token");
        }
        throw err;
      }

      const cacheKey = CacheKeys.user.byId(
        payload.tenantId || "global",
        payload.userId
      );

      let user = await cache.get<any>(cacheKey);

      if (!user) {
        user = await User.findOne({
          _id: new Types.ObjectId(payload.userId),
          isActive: true,
          isDeleted: false,
        })
          .select(
            "+permissions +accessibleDepartments +allDepartmentsAccess"
          )
          .populate("adminRole", "name permissions isActive")
          .lean()
          .exec();

        if (!user) {
          throw new UnauthorizedError(
            "User account not found or deactivated"
          );
        }

        await cache.set(cacheKey, user, 300);
      }

      if (
        user.passwordChangedAt &&
        new Date(user.passwordChangedAt).getTime() / 1000 > payload.iat
      ) {
        throw new UnauthorizedError(
          "Password was recently changed. Please log in again."
        );
      }

      const normalizedRole = resolveEffectiveRole(user);
      const mergedPermissions = mergeAdminPermissions(user);
      req.user = normalizedRole
        ? { ...user, role: normalizedRole, permissions: mergedPermissions, roleLabel: user.adminRole?.name }
        : { ...user, permissions: mergedPermissions, roleLabel: user.adminRole?.name };
      next();
    } catch (err) {
      next(err);
    }
  };
}
