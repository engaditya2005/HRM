import { Router } from "express";
import { EmployeeController } from "./employee.controller";
import { EmployeeService } from "./employee.service";
import { EmployeeRepository } from "./employee.repository";
import { CacheService } from "core/cache/cache.service";
import { validateRequest } from "core/middleware/validate-request.middleware";
import { authorizeRoles } from "core/middleware/authorize.middleware";
import { checkPermission } from "core/middleware/authorize.middleware";
import {
  createEmployeeSchema,
  updateEmployeeSchema,
  listEmployeesQuerySchema,
  employeeParamsSchema,
} from "./employee.schema";
import { USER_ROLES } from "shared/constants/roles.constant";
import { PERMISSIONS } from "shared/constants/permissions.constant";

export function createEmployeeRoutes(cache: CacheService): Router {
  const router = Router();

  const repository = new EmployeeRepository();
  const service = new EmployeeService(repository, cache);
  const controller = new EmployeeController(service);

  router.get(
    "/me",
    authorizeRoles(USER_ROLES.EMPLOYEE),
    controller.getMe
  );

  router.get(
    "/",
    authorizeRoles(
      USER_ROLES.ADMIN,
      USER_ROLES.BRANCH_ADMIN,
      USER_ROLES.JUNIOR_ADMIN,
      USER_ROLES.HR,
      USER_ROLES.MANAGER
    ),
    validateRequest({ query: listEmployeesQuerySchema }),
    controller.list
  );

  router.get(
    "/count",
    authorizeRoles(
      USER_ROLES.ADMIN,
      USER_ROLES.BRANCH_ADMIN,
      USER_ROLES.HR
    ),
    controller.getCount
  );

  router.get(
    "/:id",
    authorizeRoles(
      USER_ROLES.ADMIN,
      USER_ROLES.BRANCH_ADMIN,
      USER_ROLES.JUNIOR_ADMIN,
      USER_ROLES.HR,
      USER_ROLES.MANAGER,
      USER_ROLES.EMPLOYEE
    ),
    validateRequest({ params: employeeParamsSchema }),
    controller.getById
  );

  router.post(
    "/",
    authorizeRoles(
      USER_ROLES.ADMIN,
      USER_ROLES.BRANCH_ADMIN,
      USER_ROLES.HR
    ),
    checkPermission(PERMISSIONS.EMPLOYEE_CREATE),
    validateRequest({ body: createEmployeeSchema }),
    controller.create
  );

  router.patch(
    "/:id",
    authorizeRoles(
      USER_ROLES.ADMIN,
      USER_ROLES.BRANCH_ADMIN,
      USER_ROLES.JUNIOR_ADMIN,
      USER_ROLES.HR
    ),
    checkPermission(PERMISSIONS.EMPLOYEE_UPDATE),
    validateRequest({
      params: employeeParamsSchema,
      body: updateEmployeeSchema,
    }),
    controller.update
  );

  router.delete(
    "/:id",
    authorizeRoles(USER_ROLES.ADMIN, USER_ROLES.BRANCH_ADMIN, USER_ROLES.JUNIOR_ADMIN),
    checkPermission(PERMISSIONS.EMPLOYEE_DELETE),
    validateRequest({ params: employeeParamsSchema }),
    controller.remove
  );

  return router;
}
