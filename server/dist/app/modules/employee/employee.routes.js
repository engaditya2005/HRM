"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createEmployeeRoutes = createEmployeeRoutes;
const express_1 = require("express");
const employee_controller_1 = require("./employee.controller");
const employee_service_1 = require("./employee.service");
const employee_repository_1 = require("./employee.repository");
const validate_request_middleware_1 = require("core/middleware/validate-request.middleware");
const authorize_middleware_1 = require("core/middleware/authorize.middleware");
const authorize_middleware_2 = require("core/middleware/authorize.middleware");
const employee_schema_1 = require("./employee.schema");
const roles_constant_1 = require("shared/constants/roles.constant");
const permissions_constant_1 = require("shared/constants/permissions.constant");
function createEmployeeRoutes(cache) {
    const router = (0, express_1.Router)();
    const repository = new employee_repository_1.EmployeeRepository();
    const service = new employee_service_1.EmployeeService(repository, cache);
    const controller = new employee_controller_1.EmployeeController(service);
    router.get("/me", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.EMPLOYEE), controller.getMe);
    router.get("/", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.ADMIN, roles_constant_1.USER_ROLES.BRANCH_ADMIN, roles_constant_1.USER_ROLES.JUNIOR_ADMIN, roles_constant_1.USER_ROLES.HR, roles_constant_1.USER_ROLES.MANAGER), (0, validate_request_middleware_1.validateRequest)({ query: employee_schema_1.listEmployeesQuerySchema }), controller.list);
    router.get("/count", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.ADMIN, roles_constant_1.USER_ROLES.BRANCH_ADMIN, roles_constant_1.USER_ROLES.HR), controller.getCount);
    router.get("/:id", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.ADMIN, roles_constant_1.USER_ROLES.BRANCH_ADMIN, roles_constant_1.USER_ROLES.JUNIOR_ADMIN, roles_constant_1.USER_ROLES.HR, roles_constant_1.USER_ROLES.MANAGER, roles_constant_1.USER_ROLES.EMPLOYEE), (0, validate_request_middleware_1.validateRequest)({ params: employee_schema_1.employeeParamsSchema }), controller.getById);
    router.post("/", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.ADMIN, roles_constant_1.USER_ROLES.BRANCH_ADMIN, roles_constant_1.USER_ROLES.HR), (0, authorize_middleware_2.checkPermission)(permissions_constant_1.PERMISSIONS.EMPLOYEE_CREATE), (0, validate_request_middleware_1.validateRequest)({ body: employee_schema_1.createEmployeeSchema }), controller.create);
    router.patch("/:id", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.ADMIN, roles_constant_1.USER_ROLES.BRANCH_ADMIN, roles_constant_1.USER_ROLES.JUNIOR_ADMIN, roles_constant_1.USER_ROLES.HR), (0, authorize_middleware_2.checkPermission)(permissions_constant_1.PERMISSIONS.EMPLOYEE_UPDATE), (0, validate_request_middleware_1.validateRequest)({
        params: employee_schema_1.employeeParamsSchema,
        body: employee_schema_1.updateEmployeeSchema,
    }), controller.update);
    router.delete("/:id", (0, authorize_middleware_1.authorizeRoles)(roles_constant_1.USER_ROLES.ADMIN, roles_constant_1.USER_ROLES.BRANCH_ADMIN, roles_constant_1.USER_ROLES.JUNIOR_ADMIN), (0, authorize_middleware_2.checkPermission)(permissions_constant_1.PERMISSIONS.EMPLOYEE_DELETE), (0, validate_request_middleware_1.validateRequest)({ params: employee_schema_1.employeeParamsSchema }), controller.remove);
    return router;
}
