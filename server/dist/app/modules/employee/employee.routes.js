"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const employee_controller_1 = require("./employee.controller");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
const router = (0, express_1.Router)();
router.use(jwtAuth_middleware_1.verifyToken);
/* ============================= */
/*       EMPLOYEE ROUTES         */
/* ============================= */
// Get my profile
router.get("/me", (0, jwtAuth_middleware_1.authorizeRoles)("EMPLOYEE"), employee_controller_1.EmployeeController.getMyProfile);
// Update my profile
router.patch("/me", (0, jwtAuth_middleware_1.authorizeRoles)("EMPLOYEE"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    body: zod_1.z.object({
        firstName: zod_1.z.string().min(2).max(50).optional(),
        lastName: zod_1.z.string().min(2).max(50).optional(),
        phone: zod_1.z.string().min(10).optional(),
        alternatePhone: zod_1.z.string().min(10).optional(),
        dateOfBirth: zod_1.z.string().optional(),
        gender: zod_1.z.enum(["Male", "Female", "Other"]).optional(),
        maritalStatus: zod_1.z.enum(["Single", "Married", "Divorced", "Widowed"]).optional(),
        bloodGroup: zod_1.z.string().max(20).optional(),
        currentAddress: zod_1.z
            .object({
            street: zod_1.z.string().optional(),
            city: zod_1.z.string().optional(),
            state: zod_1.z.string().optional(),
            country: zod_1.z.string().optional(),
            pincode: zod_1.z.string().optional(),
        })
            .optional(),
        permanentAddress: zod_1.z
            .object({
            street: zod_1.z.string().optional(),
            city: zod_1.z.string().optional(),
            state: zod_1.z.string().optional(),
            country: zod_1.z.string().optional(),
            pincode: zod_1.z.string().optional(),
        })
            .optional(),
        emergencyContact: zod_1.z
            .object({
            name: zod_1.z.string().optional(),
            relationship: zod_1.z.string().optional(),
            phone: zod_1.z.string().optional(),
        })
            .optional(),
    }),
})), employee_controller_1.EmployeeController.updateMyProfile);
// Create employee
router.post("/", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"), (0, jwtAuth_middleware_1.checkPermission)("EMPLOYEE_CREATE"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    body: zod_1.z.object({
        employeeId: zod_1.z.string().optional(),
        firstName: zod_1.z.string().min(2).max(50),
        lastName: zod_1.z.string().min(2).max(50),
        email: zod_1.z.string().email(),
        phone: zod_1.z.string().min(10),
        gender: zod_1.z.enum(["Male", "Female", "Other"]),
        company: zod_1.z.string().optional(),
        branch: zod_1.z.string().optional(),
        department: zod_1.z.string().optional(),
        designation: zod_1.z.string().optional(),
        joiningDate: zod_1.z.string(),
        basicSalary: zod_1.z.number().min(0),
        employmentType: zod_1.z
            .enum(["Full-Time", "Part-Time", "Contract", "Intern", "Probation"])
            .optional(),
    }),
})), employee_controller_1.EmployeeController.createEmployee);
// Get all employees
router.get("/", (0, jwtAuth_middleware_1.checkPermission)("EMPLOYEE_VIEW"), employee_controller_1.EmployeeController.getAllEmployees);
// Get employees dropdown
router.get("/dropdown", employee_controller_1.EmployeeController.getEmployeesDropdown);
// Get employee stats
router.get("/stats", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), employee_controller_1.EmployeeController.getEmployeeStats);
// Get count
router.get("/count", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), employee_controller_1.EmployeeController.countEmployees);
// Generate employee ID
router.get("/generate-id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), employee_controller_1.EmployeeController.generateEmployeeId);
// Get by ID
router.get("/:id", (0, jwtAuth_middleware_1.checkPermission)("EMPLOYEE_VIEW"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid employee ID",
        }),
    }),
})), employee_controller_1.EmployeeController.getEmployeeById);
// Update employee
router.put("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN", "BRANCH_ADMIN"), (0, jwtAuth_middleware_1.checkPermission)("EMPLOYEE_UPDATE"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid employee ID",
        }),
    }),
})), employee_controller_1.EmployeeController.updateEmployee);
// Delete employee
router.delete("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "JUNIOR_ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid employee ID",
        }),
    }),
})), employee_controller_1.EmployeeController.deleteEmployee);
// Toggle status
router.patch("/:id/status", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid employee ID",
        }),
    }),
    body: zod_1.z.object({
        isActive: zod_1.z.boolean(),
    }),
})), employee_controller_1.EmployeeController.toggleEmployeeStatus);
exports.default = router;
