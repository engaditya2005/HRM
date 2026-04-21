import { Request, Response } from "express";
import { ApiResponse } from "core/utils/api-response.util";
import { asyncHandler } from "core/middleware/async-handler.middleware";
import { TenantService } from "./tenant.service";
import { ListTenantsQuery, TenantListFilter } from "./tenant.types";

export class TenantController {
  constructor(private readonly tenantService: TenantService) {}

  private getParamAsString(value: string | string[] | undefined): string {
    return Array.isArray(value) ? value[0] : (value ?? "");
  }

  create = asyncHandler(async (req: Request, res: Response) => {
    const tenant = await this.tenantService.createTenant(req.tenantContext, req.body);
    return ApiResponse.created(res, tenant, "Tenant created successfully");
  });

  list = asyncHandler(async (req: Request, res: Response) => {
    const { page, limit, search, isActive } = req.query as ListTenantsQuery;
    const filter: TenantListFilter = {};

    if (isActive !== undefined) {
      filter.isActive = isActive === "true";
    }

    if (search) {
      filter["$or"] = [
        { name: { $regex: search, $options: "i" } },
        { code: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }

    const result = await this.tenantService.listTenants(
      req.tenantContext,
      filter,
      { page: Number(page) || 1, limit: Number(limit) || 10 }
    );

    return ApiResponse.ok(res, result, "Tenants fetched successfully");
  });

  getById = asyncHandler(async (req: Request, res: Response) => {
    const id = this.getParamAsString(req.params.id);
    const tenant = await this.tenantService.getTenantById(req.tenantContext, id);
    return ApiResponse.ok(res, tenant, "Tenant fetched successfully");
  });

  getSelf = asyncHandler(async (_req: Request, res: Response) => {
    const tenant = await this.tenantService.getMyTenant(_req.tenantContext);
    return ApiResponse.ok(res, tenant, "Tenant fetched successfully");
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const id = this.getParamAsString(req.params.id);
    const tenant = await this.tenantService.updateTenant(req.tenantContext, id, req.body);
    return ApiResponse.ok(res, tenant, "Tenant updated successfully");
  });

  updateSelf = asyncHandler(async (req: Request, res: Response) => {
    const tenant = await this.tenantService.updateMyTenant(req.tenantContext, req.body);
    return ApiResponse.ok(res, tenant, "Tenant updated successfully");
  });

  remove = asyncHandler(async (req: Request, res: Response) => {
    const id = this.getParamAsString(req.params.id);
    await this.tenantService.deleteTenant(req.tenantContext, id);
    return ApiResponse.noContent(res);
  });

  toggleStatus = asyncHandler(async (req: Request, res: Response) => {
    const id = this.getParamAsString(req.params.id);
    const { isActive } = req.body as { isActive: boolean };
    const tenant = await this.tenantService.toggleTenantStatus(req.tenantContext, id, isActive);
    return ApiResponse.ok(
      res,
      tenant,
      `Tenant ${isActive ? "activated" : "deactivated"} successfully`
    );
  });

  count = asyncHandler(async (_req: Request, res: Response) => {
    const total = await this.tenantService.countTenants(_req.tenantContext);
    return ApiResponse.ok(res, { total }, "Tenants count fetched successfully");
  });
}

