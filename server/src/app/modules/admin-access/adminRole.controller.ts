import { Request, Response } from "express";
import httpStatus from "http-status";
import { CacheService } from "core/cache/cache.service";
import { CacheKeys } from "core/cache/cache.keys";
import { asyncHandler } from "core/middleware/async-handler.middleware";
import { ApiResponse } from "core/utils/api-response.util";
import AppError from "../../errors/AppError";
import { AdminRoleService } from "./adminRole.service";

const getCompanyId = (req: Request): unknown =>
  req.tenantContext?.tenantId || req.query.company || req.body.company;

const toCompanyString = (value: unknown): string | undefined => {
  const resolved = Array.isArray(value) ? value[0] : value;
  if (resolved == null) return undefined;
  return typeof resolved === "string" ? resolved : resolved.toString();
};

export function createAdminRoleController(cache: CacheService) {
  const invalidateTenantCache = async (companyId: unknown) => {
    if (!companyId) return;
    await cache.invalidatePattern(CacheKeys.patterns.tenant(companyId as string));
  };
  const resolveParamId = (id: string | string[]) => (Array.isArray(id) ? id[0] : id);

  return {
    listRoles: asyncHandler(async (req: Request, res: Response) => {
      const companyId = toCompanyString(getCompanyId(req));

      if (!companyId) {
        throw new AppError(httpStatus.BAD_REQUEST, "Company is required", "Company is required");
      }

      const data = await AdminRoleService.listRoles(
        companyId as string,
        req.tenantContext
      );
      return ApiResponse.ok(res, data, "Admin roles fetched successfully");
    }),

    createRole: asyncHandler(async (req: Request, res: Response) => {
      const companyId = toCompanyString(getCompanyId(req));

      if (!companyId) {
        throw new AppError(httpStatus.BAD_REQUEST, "Company is required", "Company is required");
      }

      const role = await AdminRoleService.createRole(
        req.body,
        companyId as string,
        req.tenantContext
      );
      await invalidateTenantCache(companyId);
      return ApiResponse.created(res, role, "Admin role created successfully");
    }),

    updateRole: asyncHandler(async (req: Request, res: Response) => {
      const companyId = toCompanyString(getCompanyId(req));

      if (!companyId) {
        throw new AppError(httpStatus.BAD_REQUEST, "Company is required", "Company is required");
      }

      const role = await AdminRoleService.updateRole(
        resolveParamId(req.params.id),
        req.body,
        companyId as string,
        req.tenantContext
      );
      await invalidateTenantCache(companyId);
      return ApiResponse.ok(res, role, "Admin role updated successfully");
    }),

    deactivateRole: asyncHandler(async (req: Request, res: Response) => {
      const companyId = toCompanyString(getCompanyId(req));

      if (!companyId) {
        throw new AppError(httpStatus.BAD_REQUEST, "Company is required", "Company is required");
      }

      const role = await AdminRoleService.deactivateRole(
        resolveParamId(req.params.id),
        companyId as string,
        req.tenantContext
      );
      await invalidateTenantCache(companyId);
      return ApiResponse.ok(res, role, "Admin role updated successfully");
    }),

    listAccounts: asyncHandler(async (req: Request, res: Response) => {
      const companyId = toCompanyString(getCompanyId(req));

      if (!companyId) {
        throw new AppError(httpStatus.BAD_REQUEST, "Company is required", "Company is required");
      }

      const accounts = await AdminRoleService.listAccounts(
        companyId as string,
        req.tenantContext
      );
      return ApiResponse.ok(res, accounts, "Admin accounts fetched successfully");
    }),

    createAccount: asyncHandler(async (req: Request, res: Response) => {
      const companyId = toCompanyString(getCompanyId(req));

      if (!companyId) {
        throw new AppError(httpStatus.BAD_REQUEST, "Company is required", "Company is required");
      }

      const account = await AdminRoleService.createAccount(
        req.body,
        companyId as string,
        req.user!._id,
        req.tenantContext
      );
      await invalidateTenantCache(companyId);
      return ApiResponse.created(res, account, "Admin account created successfully");
    }),

    updateAccount: asyncHandler(async (req: Request, res: Response) => {
      const companyId = toCompanyString(getCompanyId(req));

      if (!companyId) {
        throw new AppError(httpStatus.BAD_REQUEST, "Company is required", "Company is required");
      }

      const account = await AdminRoleService.updateAccount(
        resolveParamId(req.params.id),
        req.body,
        companyId as string,
        req.tenantContext
      );
      await invalidateTenantCache(companyId);
      return ApiResponse.ok(res, account, "Admin account updated successfully");
    }),

    deleteAccount: asyncHandler(async (req: Request, res: Response) => {
      const companyId = toCompanyString(getCompanyId(req));

      if (!companyId) {
        throw new AppError(httpStatus.BAD_REQUEST, "Company is required", "Company is required");
      }

      const account = await AdminRoleService.deleteAccount(
        resolveParamId(req.params.id),
        req.user!._id,
        companyId as string,
        req.tenantContext
      );
      await invalidateTenantCache(companyId);
      return ApiResponse.ok(res, account, "Admin account deleted successfully");
    }),
  };
}
