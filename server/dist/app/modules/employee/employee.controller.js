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
    var _b;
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
    else if (loggedInUser.role === "ADMIN") {
        if (branch) {
            filter.branch = branch;
        }
        else {
            filter.branch = { $in: [null, undefined] };
        }
    }
    else if (branch) {
        filter.branch = branch;
    }
    // Role-based department restriction for sub-accounts
    if (!loggedInUser.allDepartmentsAccess && ((_b = loggedInUser.accessibleDepartments) === null || _b === void 0 ? void 0 : _b.length) > 0) {
        const allowedDepts = loggedInUser.accessibleDepartments.map((id) => id.toString());
        if (department) {
            if (!allowedDepts.includes(department.toString())) {
                filter.department = { $in: [] };
            }
            else {
                filter.department = department;
            }
        }
        else {
            filter.department = { $in: loggedInUser.accessibleDepartments };
        }
    }
    else if (department) {
        filter.department = department;
    }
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
    const { id } = req.params;
    const employee = await employee_service_1.EmployeeService.getEmployeeById(id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employee fetched successfully",
        data: employee,
    });
});
EmployeeController.getMyProfile = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const loggedInUser = res.locals.user;
    const employee = await employee_service_1.EmployeeService.getEmployeeByUserId(loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Profile fetched successfully",
        data: employee,
    });
});
EmployeeController.updateMyProfile = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const loggedInUser = res.locals.user;
    const payload = req.body;
    const employee = await employee_service_1.EmployeeService.updateEmployeeByUserId(loggedInUser._id, payload);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Profile updated successfully",
        data: employee,
    });
});
EmployeeController.updateEmployee = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { id } = req.params;
    const payload = req.body;
    const employee = await employee_service_1.EmployeeService.updateEmployee(id, payload);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employee updated successfully",
        data: employee,
    });
});
EmployeeController.deleteEmployee = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { id } = req.params;
    await employee_service_1.EmployeeService.deleteEmployee(id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employee deleted successfully",
        data: null,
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
    const count = await employee_service_1.EmployeeService.countEmployees(filter);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employee count fetched successfully",
        data: { count },
    });
});
EmployeeController.toggleEmployeeStatus = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { id } = req.params;
    const { isActive } = req.body;
    const employee = await employee_service_1.EmployeeService.toggleEmployeeStatus(id, isActive);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employee status updated successfully",
        data: employee,
    });
});
EmployeeController.getEmployeesDropdown = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const loggedInUser = res.locals.user;
    const companyId = loggedInUser.role === "SUPER_ADMIN" ? req.query.company : loggedInUser.company;
    const { department, branch } = req.query;
    const result = await employee_service_1.EmployeeService.getEmployeesDropdown(companyId, department, branch);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employees fetched successfully",
        data: result,
    });
});
EmployeeController.generateEmployeeId = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const companyId = req.query.company || res.locals.user.company;
    const employeeId = await employee_service_1.EmployeeService.generateEmployeeId(companyId);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employee ID generated successfully",
        data: { employeeId },
    });
});
