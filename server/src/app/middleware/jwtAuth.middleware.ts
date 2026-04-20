import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import { env } from "../../core/config/env.config";
import User from "../modules/user/user.model";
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

export interface JwtPayload {
  id?: string;
  userId?: string;
  role: string;
  impersonatorId?: string;
  iat: number;
  exp: number;
}

export const verifyToken = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: No token provided",
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;

    const tokenUserId = decoded.userId || decoded.id;
    if (!tokenUserId || !Types.ObjectId.isValid(tokenUserId)) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Invalid token payload",
      });
    }

    const user = await User.findOne({
      _id: new Types.ObjectId(tokenUserId),
      isActive: true,
      isDeleted: false,
    })
      .select("-password -__v")
      .lean();

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: User not found",
      });
    }

    if (
      user.passwordChangedAt &&
      new Date(user.passwordChangedAt).getTime() / 1000 > decoded.iat
    ) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Session invalid. Please log in again.",
      });
    }

    const normalizedRole = resolveEffectiveRole(user);
    const mergedPermissions = mergeAdminPermissions(user);
    const adminRoleName =
      typeof user.adminRole === "object" && user.adminRole && "name" in user.adminRole
        ? user.adminRole.name
        : undefined;
    res.locals.user = normalizedRole
      ? { ...user, role: normalizedRole, permissions: mergedPermissions, roleLabel: adminRoleName }
      : { ...user, permissions: mergedPermissions, roleLabel: adminRoleName };
    if (decoded.impersonatorId) {
      res.locals.impersonatorId = decoded.impersonatorId;
    }
    next();
  } catch (error: any) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Token expired",
      });
    }
    return res.status(401).json({
      success: false,
      message: "Unauthorized: Invalid token",
    });
  }
};

export const authorizeRoles = (...allowedRoles: string[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = res.locals.user;

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Please login first",
      });
    }

    const userRole = normalizeUserRole(user.role) ?? user.role;

    if (!allowedRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Only ${allowedRoles.join(", ")} can access this resource`,
      });
    }

    next();
  };
};

export const checkPermission = (requiredPermission: string) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = res.locals.user;

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized: Please login first",
      });
    }

    const userRole = normalizeUserRole(user.role) ?? user.role;

    const hasCustomAdminRole = !!user.adminRole;

    if (
      userRole === "SUPER_ADMIN" ||
      (!hasCustomAdminRole &&
        (userRole === "ADMIN" ||
          userRole === "HR" ||
          userRole === "BRANCH_ADMIN" ||
          userRole === "JUNIOR_ADMIN"))
    ) {
      return next();
    }

    if (
      !hasCustomAdminRole &&
      (userRole === "JUNIOR_ADMIN" || userRole === "BRANCH_ADMIN") &&
      (requiredPermission === "EMPLOYEE_VIEW" ||
        requiredPermission === "ATTENDANCE_VIEW" ||
        requiredPermission === "EMPLOYEE_UPDATE")
    ) {
      return next();
    }

    if (
      !hasCustomAdminRole &&
      (userRole === "JUNIOR_ADMIN" || userRole === "BRANCH_ADMIN") &&
      (requiredPermission === "ATTENDANCE_VIEW" || requiredPermission === "ATTENDANCE_MARK")
    ) {
      return next();
    }

    if (
      user.permissions &&
      (user.permissions.includes("ALL") ||
        user.permissions.includes(requiredPermission))
    ) {
      return next();
    }

    return res.status(403).json({
      success: false,
      message: `Forbidden: You don't have '${requiredPermission}' permission`,
    });
  };
};
