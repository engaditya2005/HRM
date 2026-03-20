"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmployeeController = void 0;
const catchAsync_1 = require("../../utils/catchAsync");
const employee_service_1 = require("./employee.service");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const http_status_1 = __importDefault(require("http-status"));
const AppError_1 = __importDefault(require("../../errors/AppError"));
const axios_1 = require("axios");
class EmployeeController {
}
exports.EmployeeController = EmployeeController;
_a = EmployeeController;
EmployeeController.createEmployee = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;
    if (loggedInUser.role !== "SUPER_ADMIN") {
        payload.company = loggedInUser.company;
    }
    if (loggedInUser.role === "JUNIOR_ADMIN") {
        payload.branch = loggedInUser.branch;
    }
    if (!payload.employeeId) {
        payload.employeeId = await employee_service_1.EmployeeService.generateEmployeeId(payload.company);
    }
    const employee = await employee_service_1.EmployeeService.createEmployee(payload, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.CREATED,
        success: true,
        message: "Employee created successfully",
        data: employee,
    });
});
EmployeeController.getAllEmployees = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { page, limit, search, company, branch, department, employmentStatus, employmentType, } = req.query;
    const loggedInUser = res.locals.user;
    const filter = {};
    if (loggedInUser.role !== "SUPER_ADMIN") {
        filter.company = loggedInUser.company;
    }
    else if (company) {
        filter.company = company;
    }
    if (loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) {
        filter.branch = loggedInUser.branch;
    }
    else if (branch) {
        filter.branch = branch;
    }
    if (department)
        filter.department = department;
    if (employmentStatus)
        filter.employmentStatus = employmentStatus;
    if (employmentType)
        filter.employmentType = employmentType;
    if (search) {
        filter["$or"] = [
            { firstName: { $regex: search, $options: "i" } },
            { lastName: { $regex: search, $options: "i" } },
            { email: { $regex: search, $options: "i" } },
            { employeeId: { $regex: search, $options: "i" } },
            { phone: { $regex: search, $options: "i" } },
        ];
    }
    const result = await employee_service_1.EmployeeService.getAllEmployees(filter, {
        page: Number(page) || 1,
        limit: Number(limit) || 10,
    });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employees fetched successfully",
        data: result,
    });
});
EmployeeController.getEmployeeById = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d, _e, _f, _g;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    const employeeId = Array.isArray(id) ? id[0] : id;
    const employee = await employee_service_1.EmployeeService.getEmployeeById(employeeId);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = employee.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot access this employee");
    }
    if ((loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
        ((_f = (_e = employee.branch) === null || _e === void 0 ? void 0 : _e._id) === null || _f === void 0 ? void 0 : _f.toString()) !== ((_g = loggedInUser.branch) === null || _g === void 0 ? void 0 : _g.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You can only access employees from your branch");
    }
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employee fetched successfully",
        data: employee,
    });
});
EmployeeController.updateEmployee = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d, _e, _f, _g;
    const { id } = req.params;
    const payload = req.body;
    const loggedInUser = res.locals.user;
    const existingEmployee = await employee_service_1.EmployeeService.getEmployeeById(id);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = existingEmployee.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot update this employee");
    }
    if ((loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
        ((_f = (_e = existingEmployee.branch) === null || _e === void 0 ? void 0 : _e._id) === null || _f === void 0 ? void 0 : _f.toString()) !== ((_g = loggedInUser.branch) === null || _g === void 0 ? void 0 : _g.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You can only update employees from your branch");
    }
    if (loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) {
        payload.branch = loggedInUser.branch;
        payload.company = loggedInUser.company;
    }
    const employee = await employee_service_1.EmployeeService.updateEmployee(id, payload);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employee updated successfully",
        data: employee,
    });
});
EmployeeController.deleteEmployee = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d, _e, _f, _g;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    const existingEmployee = await employee_service_1.EmployeeService.getEmployeeById(id);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = existingEmployee.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot delete this employee");
    }
    if ((loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
        ((_f = (_e = existingEmployee.branch) === null || _e === void 0 ? void 0 : _e._id) === null || _f === void 0 ? void 0 : _f.toString()) !== ((_g = loggedInUser.branch) === null || _g === void 0 ? void 0 : _g.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You can only delete employees from your branch");
    }
    await employee_service_1.EmployeeService.deleteEmployee(id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employee deleted successfully",
        data: null,
    });
});
EmployeeController.toggleEmployeeStatus = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d, _e, _f, _g;
    const { id } = req.params;
    const { isActive } = req.body;
    const loggedInUser = res.locals.user;
    const existingEmployee = await employee_service_1.EmployeeService.getEmployeeById(id);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = existingEmployee.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot update this employee");
    }
    if ((loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
        ((_f = (_e = existingEmployee.branch) === null || _e === void 0 ? void 0 : _e._id) === null || _f === void 0 ? void 0 : _f.toString()) !== ((_g = loggedInUser.branch) === null || _g === void 0 ? void 0 : _g.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You can only update employees from your branch");
    }
    const employee = await employee_service_1.EmployeeService.toggleEmployeeStatus(id, isActive);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: `Employee ${isActive ? "activated" : "deactivated"} successfully`,
        data: employee,
    });
});
EmployeeController.getEmployeesDropdown = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b;
    const loggedInUser = res.locals.user;
    const companyId = req.query.company || loggedInUser.company;
    const departmentId = req.query.department;
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        (companyId === null || companyId === void 0 ? void 0 : companyId.toString()) !== ((_b = loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    const branchId = loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)
        ? loggedInUser.branch
        : undefined;
    const employees = await employee_service_1.EmployeeService.getEmployeesDropdown(companyId, departmentId, branchId);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employees fetched successfully",
        data: employees,
    });
});
EmployeeController.getEmployeeStats = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const loggedInUser = res.locals.user;
    const companyId = loggedInUser.role === "SUPER_ADMIN" ? req.query.company : loggedInUser.company;
    const stats = await employee_service_1.EmployeeService.getEmployeeStats(companyId);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employee stats fetched successfully",
        data: stats,
    });
});
EmployeeController.countEmployees = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const loggedInUser = res.locals.user;
    const filter = {};
    if (loggedInUser.role !== "SUPER_ADMIN") {
        filter.company = loggedInUser.company;
    }
    if (loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) {
        filter.branch = loggedInUser.branch;
    }
    const total = await employee_service_1.EmployeeService.countEmployees(filter);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employees count fetched successfully",
        data: { total },
    });
});
EmployeeController.generateEmployeeId = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const loggedInUser = res.locals.user;
    const companyId = req.query.company || loggedInUser.company;
    const employeeId = await employee_service_1.EmployeeService.generateEmployeeId(companyId);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employee ID generated successfully",
        data: { employeeId },
    });
});
EmployeeController.getMyProfile = (0, catchAsync_1.catchAsync)(async (_req, res) => {
    const loggedInUser = res.locals.user;
    const employee = await employee_service_1.EmployeeService.getEmployeeByUserId(loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "My profile fetched successfully",
        data: employee,
    });
});
EmployeeController.updateMyProfile = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const loggedInUser = res.locals.user;
    // Employees should not be able to self-edit their profile; view-only.
    throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Profile is view-only. Contact admin to update.");
});
