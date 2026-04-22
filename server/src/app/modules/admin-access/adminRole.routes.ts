import { Router } from "express";
import { CacheService } from "core/cache/cache.service";
import { createAuthenticateMiddleware } from "core/middleware/authenticate.middleware";
import { tenantContextMiddleware } from "core/middleware/tenant-context.middleware";
import { authorizeRoles } from "core/middleware/authorize.middleware";
import { validateRequest } from "core/middleware/validate-request.middleware";
import { USER_ROLES } from "shared/constants/roles.constant";
import { createAdminRoleController } from "./adminRole.controller";
import { adminRoleValidation } from "./adminRole.validation";

export function createAdminRoleRoutes(cache: CacheService): Router {
  const router = Router();
  const authenticate = createAuthenticateMiddleware(cache);
  const controller = createAdminRoleController(cache);

  router.use(authenticate);
  router.use(tenantContextMiddleware);
  router.use(authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN, USER_ROLES.BRANCH_ADMIN, USER_ROLES.HR, USER_ROLES.MANAGER, USER_ROLES.JUNIOR_ADMIN));

  router.get(
    "/roles",
    controller.listRoles
  );

  router.post(
    "/roles",
    validateRequest({ body: adminRoleValidation.createRoleSchema.shape.body }),
    controller.createRole
  );

  router.put(
    "/roles/:id",
    validateRequest({
      params: adminRoleValidation.updateRoleSchema.shape.params,
      body: adminRoleValidation.updateRoleSchema.shape.body,
    }),
    controller.updateRole
  );

  router.delete(
    "/roles/:id",
    controller.deactivateRole
  );

  router.get(
    "/accounts",
    controller.listAccounts
  );

  router.post(
    "/accounts",
    validateRequest({ body: adminRoleValidation.createAccountSchema.shape.body }),
    controller.createAccount
  );

  router.put(
    "/accounts/:id",
    validateRequest({
      params: adminRoleValidation.updateAccountSchema.shape.params,
      body: adminRoleValidation.updateAccountSchema.shape.body,
    }),
    controller.updateAccount
  );

  router.delete(
    "/accounts/:id",
    controller.deleteAccount
  );

  return router;
}
