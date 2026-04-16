"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAuthRoutes = createAuthRoutes;
const express_1 = require("express");
const auth_controller_1 = require("./auth.controller");
const auth_service_1 = require("./auth.service");
const validate_request_middleware_1 = require("core/middleware/validate-request.middleware");
const no_store_cache_middleware_1 = require("core/middleware/no-store-cache.middleware");
const authenticate_middleware_1 = require("core/middleware/authenticate.middleware");
const tenant_context_middleware_1 = require("core/middleware/tenant-context.middleware");
const authorize_middleware_1 = require("core/middleware/authorize.middleware");
const auth_schema_1 = require("./auth.schema");
const roles_constant_1 = require("shared/constants/roles.constant");
function createAuthRoutes(cache) {
    const router = (0, express_1.Router)();
    router.use(no_store_cache_middleware_1.noStoreCache);
    const service = new auth_service_1.AuthService(cache);
    const controller = new auth_controller_1.AuthController(service);
    const authenticate = (0, authenticate_middleware_1.createAuthenticateMiddleware)(cache);
    router.post("/login", (0, validate_request_middleware_1.validateRequest)({ body: auth_schema_1.loginSchema }), controller.login);
    router.post("/refresh", (0, validate_request_middleware_1.validateRequest)({ body: auth_schema_1.refreshTokenSchema }), controller.refresh);
    router.post("/logout", authenticate, controller.logout);
    router.get("/me", authenticate, tenant_context_middleware_1.tenantContextMiddleware, controller.me);
    router.post("/switch-user", authenticate, tenant_context_middleware_1.tenantContextMiddleware, (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.SUPER_ADMIN, roles_constant_1.USER_ROLES.ADMIN), (0, validate_request_middleware_1.validateRequest)({ body: auth_schema_1.switchUserSchema }), controller.switchUser);
    return router;
}
