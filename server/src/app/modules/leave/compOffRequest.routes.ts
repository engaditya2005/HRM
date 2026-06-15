import { Router } from "express";
import { CompOffRequestController } from "./compOffRequest.controller";
import { verifyToken, authorizeRoles } from "../../middleware/jwtAuth.middleware";

const router = Router();

router.use(verifyToken);

// Submit a request (Usually employee, but allow admin/HR as well)
router.post("/", CompOffRequestController.createRequest);

// List requests (Employees see theirs, Admin/HR see all)
router.get("/", CompOffRequestController.listRequests);

// Approve or reject request (Admin/HR only)
router.patch(
  "/:id/status",
  authorizeRoles("SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN", "HR"),
  CompOffRequestController.updateStatus
);

export default router;
