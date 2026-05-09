import { Router } from "express";
import { BiometricController } from "./biometric.controller";
import { authorizeRoles, checkPermission } from "core/middleware/authorize.middleware";
import { USER_ROLES } from "shared/constants/roles.constant";
import { PERMISSIONS } from "shared/constants/permissions.constant";

export function createBiometricAdminRoutes(): Router {
  const router = Router();

  router.get(
    "/enrollment/candidates",
    authorizeRoles(
      USER_ROLES.ADMIN,
      USER_ROLES.BRANCH_ADMIN,
      USER_ROLES.JUNIOR_ADMIN,
      USER_ROLES.HR
    ),
    checkPermission(PERMISSIONS.EMPLOYEE_VIEW),
    BiometricController.getEnrollmentCandidates
  );

  router.get(
    "/enrollment/prompts",
    authorizeRoles(
      USER_ROLES.ADMIN,
      USER_ROLES.BRANCH_ADMIN,
      USER_ROLES.JUNIOR_ADMIN,
      USER_ROLES.HR
    ),
    checkPermission(PERMISSIONS.EMPLOYEE_VIEW),
    BiometricController.getEnrollmentPrompts
  );

  router.patch(
    "/enrollment/:employeeId/map",
    authorizeRoles(
      USER_ROLES.ADMIN,
      USER_ROLES.BRANCH_ADMIN,
      USER_ROLES.JUNIOR_ADMIN,
      USER_ROLES.HR
    ),
    checkPermission(PERMISSIONS.EMPLOYEE_UPDATE),
    BiometricController.mapEnrollment
  );

  router.patch(
    "/enrollment/:employeeId/status",
    authorizeRoles(
      USER_ROLES.ADMIN,
      USER_ROLES.BRANCH_ADMIN,
      USER_ROLES.JUNIOR_ADMIN,
      USER_ROLES.HR
    ),
    checkPermission(PERMISSIONS.EMPLOYEE_UPDATE),
    BiometricController.updateEnrollmentStatus
  );

  router.post(
    "/enrollment/bulk-map",
    authorizeRoles(
      USER_ROLES.ADMIN,
      USER_ROLES.BRANCH_ADMIN,
      USER_ROLES.JUNIOR_ADMIN,
      USER_ROLES.HR
    ),
    checkPermission(PERMISSIONS.EMPLOYEE_UPDATE),
    BiometricController.bulkMapEnrollment
  );

  router.post(
    "/enrollment/prompts/:enrollNo/resolve",
    authorizeRoles(
      USER_ROLES.ADMIN,
      USER_ROLES.BRANCH_ADMIN,
      USER_ROLES.JUNIOR_ADMIN,
      USER_ROLES.HR
    ),
    checkPermission(PERMISSIONS.EMPLOYEE_UPDATE),
    BiometricController.resolveEnrollmentPrompt
  );

  // Secured mirrors of device management/debug routes
  router.get("/inbound-events", BiometricController.getInboundEvents);
  router.get("/punch-logs", BiometricController.getPunchLogs);
  router.get("/unlinked-punches", BiometricController.getUnlinkedPunches);
  router.post("/reprocess", BiometricController.reprocessFailedPunches);
  router.post("/devices", BiometricController.registerDevice);
  router.get("/devices", BiometricController.listDevices);
  router.patch("/devices/:id", BiometricController.updateDevice);
  router.delete("/devices/:id", BiometricController.deleteDevice);

  return router;
}

