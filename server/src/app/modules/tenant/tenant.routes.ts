import { Router } from "express";
import { CacheService } from "core/cache/cache.service";
import { validateRequest } from "core/middleware/validate-request.middleware";
import { authorizeRoles } from "core/middleware/authorize.middleware";
import { USER_ROLES } from "shared/constants/roles.constant";
import { TenantController } from "./tenant.controller";
import { TenantService } from "./tenant.service";
import {
  createTenantSchema,
  listTenantsQuerySchema,
  tenantParamsSchema,
  toggleTenantStatusSchema,
  updateTenantSchema,
  updateTenantSelfSchema,
} from "./tenant.schema";

export function createTenantRoutes(_cache: CacheService): Router {
  const router = Router();

  const service = new TenantService();
  const controller = new TenantController(service);

  router.get(
    "/",
    authorizeRoles(USER_ROLES.SUPER_ADMIN),
    validateRequest({ query: listTenantsQuerySchema }),
    controller.list
  );

  router.get(
    "/count",
    authorizeRoles(USER_ROLES.SUPER_ADMIN),
    controller.count
  );

  router.get(
    "/self",
    authorizeRoles(USER_ROLES.ADMIN),
    controller.getSelf
  );

  router.put(
    "/self",
    authorizeRoles(USER_ROLES.ADMIN),
    validateRequest({ body: updateTenantSelfSchema }),
    controller.updateSelf
  );

  router.get(
    "/:id",
    authorizeRoles(USER_ROLES.SUPER_ADMIN),
    validateRequest({ params: tenantParamsSchema }),
    controller.getById
  );

  router.post(
    "/",
    authorizeRoles(USER_ROLES.SUPER_ADMIN),
    validateRequest({ body: createTenantSchema }),
    controller.create
  );

  router.patch(
    "/:id",
    authorizeRoles(USER_ROLES.SUPER_ADMIN),
    validateRequest({ params: tenantParamsSchema, body: updateTenantSchema }),
    controller.update
  );

  router.delete(
    "/:id",
    authorizeRoles(USER_ROLES.SUPER_ADMIN),
    validateRequest({ params: tenantParamsSchema }),
    controller.remove
  );

  router.patch(
    "/:id/status",
    authorizeRoles(USER_ROLES.SUPER_ADMIN),
    validateRequest({ params: tenantParamsSchema, body: toggleTenantStatusSchema }),
    controller.toggleStatus
  );

  return router;
}
