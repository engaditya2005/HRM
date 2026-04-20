import { Request, Response, NextFunction } from "express";
import { UserRole, USER_ROLES, normalizeUserRole } from "../../shared/constants/roles.constant";
import { Permission } from "../../shared/constants/permissions.constant";
import { ForbiddenError } from "../errors/forbidden.error";
import { UnauthorizedError } from "../errors/unauthorized.error";

export function authorizeRoles(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new UnauthorizedError("Authentication required");
    }

    const userRole =
      normalizeUserRole(req.user.role) ?? (req.user.role as UserRole);

    if (userRole === USER_ROLES.SUPER_ADMIN) {
      return next();
    }

    if (!allowedRoles.includes(userRole)) {
      throw new ForbiddenError(
        `Role '${userRole}' is not authorized for this action. Required: ${allowedRoles.join(", ")}`
      );
    }

    next();
  };
}

export function checkPermission(...requiredPermissions: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new UnauthorizedError("Authentication required");
    }

    const userRole =
      normalizeUserRole(req.user.role) ?? (req.user.role as UserRole);

    const hasCustomAdminRole = !!(req.user as any)?.adminRole;

    // Legacy admin roles keep broad access, but custom admin templates must honor permissions.
    if (
      userRole === USER_ROLES.SUPER_ADMIN ||
      (!hasCustomAdminRole &&
        (userRole === USER_ROLES.ADMIN ||
          userRole === USER_ROLES.BRANCH_ADMIN ||
          userRole === USER_ROLES.JUNIOR_ADMIN ||
          userRole === USER_ROLES.HR))
    ) {
      return next();
    }

    const userPermissions = new Set(req.tenantContext.permissions);

    const missing = requiredPermissions.filter(
      (perm) => !userPermissions.has(perm)
    );

    if (missing.length > 0) {
      throw new ForbiddenError(
        `Missing required permissions: ${missing.join(", ")}`
      );
    }

    next();
  };
}

export function authorizeComposite(
  allowedRoles: UserRole[],
  requiredPermissions: Permission[]
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    authorizeRoles(...allowedRoles)(req, res, (err?: any) => {
      if (err) return next(err);
      checkPermission(...requiredPermissions)(req, res, next);
    });
  };
}
