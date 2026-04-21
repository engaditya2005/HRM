import { Request, Response, NextFunction } from "express";
import { Types } from "mongoose";
import { ITenantContext } from "../../shared/interfaces/tenant-context.interface";
import { UserRole } from "../../shared/constants/roles.constant";
import { UnauthorizedError } from "../errors/unauthorized.error";

/**
 * Builds request-scoped tenant context after authenticate.
 * SUPER_ADMIN users typically have no company: tenantId/branchId stay null; they still
 * get a context (userId, role, permissions) so routes like POST /tenants can run.
 */
export function tenantContextMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const user = req.user;

  if (!user) {
    throw new UnauthorizedError("Authentication required before tenant context");
  }

  const permissions = user.permissions ?? [];
  const accessibleDepartments = user.accessibleDepartments ?? [];

  const context: ITenantContext = Object.freeze({
    userId: user._id as Types.ObjectId,
    tenantId: user.company ?? null,
    branchId: user.branch ?? null,
    role: user.role as UserRole,
    permissions: Object.freeze([...permissions]) as ReadonlyArray<string>,
    accessibleDepartments: Object.freeze(
      [...accessibleDepartments]
    ) as ReadonlyArray<Types.ObjectId>,
    allDepartmentsAccess: user.allDepartmentsAccess ?? true,
    isImpersonating: !!(req as any)._impersonating,
    originalUserId: (req as any)._originalUserId,
  });

  req.tenantContext = context;

  next();
}