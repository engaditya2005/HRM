import { Router } from "express";
import { AuthController } from "./auth.controller";
import { AuthService } from "./auth.service";
import { CacheService } from "core/cache/cache.service";
import { validateRequest } from "core/middleware/validate-request.middleware";
import { noStoreCache } from "core/middleware/no-store-cache.middleware";
import { createAuthenticateMiddleware } from "core/middleware/authenticate.middleware";
import { tenantContextMiddleware } from "core/middleware/tenant-context.middleware";
import { authorizeRoles } from "core/middleware/authorize.middleware";
import { loginSchema, refreshTokenSchema, switchUserSchema } from "./auth.schema";
import { USER_ROLES } from "shared/constants/roles.constant";

export function createAuthRoutes(cache: CacheService): Router {
  const router = Router();

  router.use(noStoreCache);

  const service = new AuthService(cache);
  const controller = new AuthController(service);
  const authenticate = createAuthenticateMiddleware(cache);

  router.post(
    "/login",
    validateRequest({ body: loginSchema }),
    controller.login
  );

  router.post(
    "/refresh",
    validateRequest({ body: refreshTokenSchema }),
    controller.refresh
  );

  router.post(
    "/logout",
    authenticate,
    controller.logout
  );

  router.get(
    "/me",
    authenticate,
    tenantContextMiddleware,
    controller.me
  );

  router.post(
    "/switch-user",
    authenticate,
    tenantContextMiddleware,
    authorizeRoles(USER_ROLES.SUPER_ADMIN, USER_ROLES.ADMIN),
    validateRequest({ body: switchUserSchema }),
    controller.switchUser
  );

  return router;
}