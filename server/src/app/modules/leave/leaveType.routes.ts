import { Router } from "express";
import { LeaveTypeController } from "./leaveType.controller";
import { verifyToken, authorizeRoles } from "../../middleware/jwtAuth.middleware";

const router = Router();

router.use(verifyToken);

/* =============================
     ADMIN – LEAVE TYPE CRUD
   ============================= */

// Create leave type (Company Admin only)
router.post(
  "/",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  LeaveTypeController.createLeaveType
);

// Get all leave types (all roles can fetch to populate dropdowns)
router.get("/", LeaveTypeController.getAllLeaveTypes);

// Get leave type by ID
router.get("/:id", LeaveTypeController.getLeaveTypeById);

// Update leave type
router.patch(
  "/:id",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  LeaveTypeController.updateLeaveType
);

// Delete leave type
router.delete(
  "/:id",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  LeaveTypeController.deleteLeaveType
);

// Manually re-assign to all employees (admin trigger)
router.post(
  "/:id/assign",
  authorizeRoles("SUPER_ADMIN", "ADMIN"),
  LeaveTypeController.assignToEmployees
);

export default router;
