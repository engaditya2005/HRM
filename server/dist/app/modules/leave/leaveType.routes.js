"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const leaveType_controller_1 = require("./leaveType.controller");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
const router = (0, express_1.Router)();
router.use(jwtAuth_middleware_1.verifyToken);
/* =============================
     ADMIN – LEAVE TYPE CRUD
   ============================= */
// Create leave type (Company Admin only)
router.post("/", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), leaveType_controller_1.LeaveTypeController.createLeaveType);
// Get all leave types (all roles can fetch to populate dropdowns)
router.get("/", leaveType_controller_1.LeaveTypeController.getAllLeaveTypes);
// Get leave type by ID
router.get("/:id", leaveType_controller_1.LeaveTypeController.getLeaveTypeById);
// Update leave type
router.patch("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), leaveType_controller_1.LeaveTypeController.updateLeaveType);
// Delete leave type
router.delete("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), leaveType_controller_1.LeaveTypeController.deleteLeaveType);
// Manually re-assign to all employees (admin trigger)
router.post("/:id/assign", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), leaveType_controller_1.LeaveTypeController.assignToEmployees);
exports.default = router;
