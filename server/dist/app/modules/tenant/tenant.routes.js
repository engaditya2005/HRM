"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTenantRoutes = createTenantRoutes;
const express_1 = require("express");
const validate_request_middleware_1 = require("core/middleware/validate-request.middleware");
const authorize_middleware_1 = require("core/middleware/authorize.middleware");
const roles_constant_1 = require("shared/constants/roles.constant");
const tenant_controller_1 = require("./tenant.controller");
const tenant_service_1 = require("./tenant.service");
const tenant_schema_1 = require("./tenant.schema");
function createTenantRoutes(_cache) {
    const router = (0, express_1.Router)();
    const service = new tenant_service_1.TenantService();
    const controller = new tenant_controller_1.TenantController(service);
    router.get("/", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.SUPER_ADMIN), (0, validate_request_middleware_1.validateRequest)({ query: tenant_schema_1.listTenantsQuerySchema }), controller.list);
    router.get("/count", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.SUPER_ADMIN), controller.count);
    router.get("/self", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.ADMIN), controller.getSelf);
    router.put("/self", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.ADMIN), (0, validate_request_middleware_1.validateRequest)({ body: tenant_schema_1.updateTenantSelfSchema }), controller.updateSelf);
    router.get("/:id", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.SUPER_ADMIN), (0, validate_request_middleware_1.validateRequest)({ params: tenant_schema_1.tenantParamsSchema }), controller.getById);
    router.post("/", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.SUPER_ADMIN), (0, validate_request_middleware_1.validateRequest)({ body: tenant_schema_1.createTenantSchema }), controller.create);
    router.patch("/:id", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.SUPER_ADMIN), (0, validate_request_middleware_1.validateRequest)({ params: tenant_schema_1.tenantParamsSchema, body: tenant_schema_1.updateTenantSchema }), controller.update);
    router.delete("/:id", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.SUPER_ADMIN), (0, validate_request_middleware_1.validateRequest)({ params: tenant_schema_1.tenantParamsSchema }), controller.remove);
    router.patch("/:id/status", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.SUPER_ADMIN), (0, validate_request_middleware_1.validateRequest)({ params: tenant_schema_1.tenantParamsSchema, body: tenant_schema_1.toggleTenantStatusSchema }), controller.toggleStatus);
    return router;
}
