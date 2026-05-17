import { Router } from "express";
import { reportsController } from "./reports.controller";
import { verifyToken, authorizeRoles } from "../../middleware/jwtAuth.middleware";

export function createReportsRoutes(): Router {
  const router = Router();
  router.use(verifyToken);
  router.get(
    "/attendance",
    authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN"),
    reportsController.getAttendanceReport
  );
  return router;
}
