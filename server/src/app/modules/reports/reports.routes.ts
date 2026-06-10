import { Router } from "express";
import { reportsController } from "./reports.controller";
import { verifyToken, authorizeRoles } from "../../middleware/jwtAuth.middleware";

export function createReportsRoutes(): Router {
  const router = Router();
  router.use(verifyToken);
  router.get(
    "/attendance",
    authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"),
    reportsController.getAttendanceReport
  );
  router.get(
    "/punch-state",
    authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"),
    reportsController.getPunchStateReport
  );
  router.get(
    "/muster-roll",
    authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN", "HR"),
    reportsController.getMusterRollReport
  );
  return router;
}
