"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmployeeController = void 0;
const api_response_util_1 = require("core/utils/api-response.util");
const async_handler_middleware_1 = require("core/middleware/async-handler.middleware");
class EmployeeController {
    constructor(employeeService) {
        this.employeeService = employeeService;
        this.create = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            const employee = await this.employeeService.createEmployee(req.tenantContext, req.body);
            return api_response_util_1.ApiResponse.created(res, employee, "Employee created successfully");
        });
        this.getMe = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            const employee = await this.employeeService.getMyEmployee(req.tenantContext);
            return api_response_util_1.ApiResponse.ok(res, employee);
        });
        this.getById = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            const id = this.getParamAsString(req.params.id);
            const employee = await this.employeeService.getEmployeeById(req.tenantContext, id);
            return api_response_util_1.ApiResponse.ok(res, employee);
        });
        this.list = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            var _a;
            const query = (_a = req.validatedQuery) !== null && _a !== void 0 ? _a : req.query;
            const { page, limit, sortBy, sortOrder, search, ...filters } = query;
            const result = await this.employeeService.listEmployees(req.tenantContext, filters, { page, limit, sortBy, sortOrder, search });
            return api_response_util_1.ApiResponse.paginated(res, result.data, result.pagination, "Employees retrieved successfully");
        });
        this.update = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            const id = this.getParamAsString(req.params.id);
            const employee = await this.employeeService.updateEmployee(req.tenantContext, id, req.body);
            return api_response_util_1.ApiResponse.ok(res, employee, "Employee updated successfully");
        });
        this.remove = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            const id = this.getParamAsString(req.params.id);
            await this.employeeService.deleteEmployee(req.tenantContext, id);
            return api_response_util_1.ApiResponse.noContent(res);
        });
        this.getCount = (0, async_handler_middleware_1.asyncHandler)(async (req, res) => {
            const count = await this.employeeService.getEmployeeCount(req.tenantContext);
            return api_response_util_1.ApiResponse.ok(res, { count });
        });
    }
    getParamAsString(value) {
        return Array.isArray(value) ? value[0] : (value !== null && value !== void 0 ? value : "");
    }
}
exports.EmployeeController = EmployeeController;
