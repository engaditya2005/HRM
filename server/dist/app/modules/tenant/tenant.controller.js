"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TenantController = void 0;
const api_response_util_1 = require("core/utils/api-response.util");
const async_handler_middleware_1 = require("core/middleware/async-handler.middleware");
class TenantController {
    constructor(tenantService) {
        this.tenantService = tenantService;
        this.create = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            const tenant = await this.tenantService.createTenant(req.tenantContext, req.body);
            return api_response_util_1.ApiResponse.created(res, tenant, "Tenant created successfully");
        });
        this.list = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            const { page, limit, search, isActive } = req.query;
            const filter = {};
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
            const result = await this.tenantService.listTenants(req.tenantContext, filter, { page: Number(page) || 1, limit: Number(limit) || 10 });
            return api_response_util_1.ApiResponse.ok(res, result, "Tenants fetched successfully");
        });
        this.getById = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            const id = this.getParamAsString(req.params.id);
            const tenant = await this.tenantService.getTenantById(req.tenantContext, id);
            return api_response_util_1.ApiResponse.ok(res, tenant, "Tenant fetched successfully");
        });
        this.getSelf = (0, async_handler_middleware_1.asyncHandler)(async (_req, res) => {
            const tenant = await this.tenantService.getMyTenant(_req.tenantContext);
            return api_response_util_1.ApiResponse.ok(res, tenant, "Tenant fetched successfully");
        });
        this.update = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            const id = this.getParamAsString(req.params.id);
            const tenant = await this.tenantService.updateTenant(req.tenantContext, id, req.body);
            return api_response_util_1.ApiResponse.ok(res, tenant, "Tenant updated successfully");
        });
        this.updateSelf = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            const tenant = await this.tenantService.updateMyTenant(req.tenantContext, req.body);
            return api_response_util_1.ApiResponse.ok(res, tenant, "Tenant updated successfully");
        });
        this.remove = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            const id = this.getParamAsString(req.params.id);
            await this.tenantService.deleteTenant(req.tenantContext, id);
            return api_response_util_1.ApiResponse.noContent(res);
        });
        this.toggleStatus = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            const id = this.getParamAsString(req.params.id);
            const { isActive } = req.body;
            const tenant = await this.tenantService.toggleTenantStatus(req.tenantContext, id, isActive);
            return api_response_util_1.ApiResponse.ok(res, tenant, `Tenant ${isActive ? "activated" : "deactivated"} successfully`);
        });
        this.count = (0, async_handler_middleware_1.asyncHandler)(async (_req, res) => {
            const total = await this.tenantService.countTenants(_req.tenantContext);
            return api_response_util_1.ApiResponse.ok(res, { total }, "Tenants count fetched successfully");
        });
    }
    getParamAsString(value) {
        return Array.isArray(value) ? value[0] : (value !== null && value !== void 0 ? value : "");
    }
}
exports.TenantController = TenantController;
