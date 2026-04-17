"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.RosterController = void 0;
const http_status_1 = __importDefault(require("http-status"));
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
const catchAsync_1 = require("../../utils/catchAsync");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const shift_model_1 = __importDefault(require("../shift/shift.model"));
const roster_service_1 = require("./roster.service");
class RosterController {
}
exports.RosterController = RosterController;
_a = RosterController;
RosterController.createRoster = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b;
    const payload = req.body;
    const loggedInUser = res.locals.user;
    if (loggedInUser.role !== "SUPER_ADMIN") {
        payload.company = loggedInUser.company;
    }
    const employee = await employee_model_1.default.findById(payload.employee).lean();
    if (!employee || employee.isDeleted) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
    }
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        employee.company.toString() !== ((_b = loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    if (payload.shift) {
        const shift = await shift_model_1.default.findById(payload.shift).lean();
        if (!shift || shift.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Shift not found!");
        }
        if (shift.company.toString() !== employee.company.toString()) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Shift and employee must belong to same company");
        }
    }
    payload.company = employee.company;
    payload.branch = employee.branch;
    const roster = await roster_service_1.RosterService.createRoster(payload, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.CREATED,
        success: true,
        message: "Roster created successfully",
        data: roster,
    });
});
RosterController.bulkAssignRoster = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;
    if (loggedInUser.role !== "SUPER_ADMIN") {
        payload.company = loggedInUser.company;
    }
    const employees = await employee_model_1.default.find({
        _id: { $in: payload.employees },
        isDeleted: false,
        company: payload.company,
    })
        .select("_id company branch")
        .lean();
    if (employees.length !== payload.employees.length) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "One or more employees are invalid for this company");
    }
    if (payload.shift) {
        const shift = await shift_model_1.default.findById(payload.shift).lean();
        if (!shift || shift.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Shift not found!");
        }
        if (shift.company.toString() !== payload.company.toString()) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Shift does not belong to this company");
        }
    }
    const result = await roster_service_1.RosterService.bulkAssignRoster(payload, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Roster scheduled successfully",
        data: result,
    });
});
RosterController.getAllRosters = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { page, limit, company, employee, shift, status, isPublished, startDate, endDate, } = req.query;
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
    if (employee)
        filter.employee = employee;
    if (shift)
        filter.shift = shift;
    if (status)
        filter.status = status;
    if (isPublished !== undefined)
        filter.isPublished = isPublished === "true";
    if (startDate || endDate) {
        const dateFilter = {};
        if (startDate) {
            const start = new Date(startDate);
            start.setHours(0, 0, 0, 0);
            dateFilter.$gte = start;
        }
        if (endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            dateFilter.$lte = end;
        }
        filter.rosterDate = dateFilter;
    }
    const result = await roster_service_1.RosterService.getAllRosters(filter, {
        page: Number(page) || 1,
        limit: Number(limit) || 31,
    });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Rosters fetched successfully",
        data: result,
    });
});
RosterController.getRosterById = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    const rosterId = Array.isArray(id) ? id[0] : id;
    const roster = await roster_service_1.RosterService.getRosterById(rosterId);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = roster.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Roster fetched successfully",
        data: roster,
    });
});
RosterController.getEmployeeRoster = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b;
    const { id } = req.params;
    const { month, year } = req.query;
    const loggedInUser = res.locals.user;
    const employeeId = Array.isArray(id) ? id[0] : id;
    const employee = await employee_model_1.default.findById(employeeId).lean();
    if (!employee || employee.isDeleted) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
    }
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        employee.company.toString() !== ((_b = loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    const currentDate = new Date();
    const monthNum = month ? Number(month) : currentDate.getMonth() + 1;
    const yearNum = year ? Number(year) : currentDate.getFullYear();
    const result = await roster_service_1.RosterService.getEmployeeRoster(employee._id, monthNum, yearNum);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employee roster fetched successfully",
        data: result,
    });
});
RosterController.updateRoster = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { id } = req.params;
    const payload = req.body;
    const loggedInUser = res.locals.user;
    const rosterId = Array.isArray(id) ? id[0] : id;
    const existingRoster = await roster_service_1.RosterService.getRosterById(rosterId);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = existingRoster.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    if (payload.employee) {
        const employee = await employee_model_1.default.findById(payload.employee).lean();
        if (!employee || employee.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
        }
    }
    if (payload.shift) {
        const shift = await shift_model_1.default.findById(payload.shift).lean();
        if (!shift || shift.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Shift not found!");
        }
    }
    const roster = await roster_service_1.RosterService.updateRoster(rosterId, payload);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Roster updated successfully",
        data: roster,
    });
});
RosterController.publishRoster = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { id } = req.params;
    const { isPublished } = req.body;
    const loggedInUser = res.locals.user;
    const rosterId = Array.isArray(id) ? id[0] : id;
    const existingRoster = await roster_service_1.RosterService.getRosterById(rosterId);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = existingRoster.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    const roster = await roster_service_1.RosterService.publishRoster(rosterId, isPublished);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: `Roster ${isPublished ? "published" : "unpublished"} successfully`,
        data: roster,
    });
});
RosterController.deleteRoster = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    const rosterId = Array.isArray(id) ? id[0] : id;
    const existingRoster = await roster_service_1.RosterService.getRosterById(rosterId);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = existingRoster.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    await roster_service_1.RosterService.deleteRoster(rosterId);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Roster deleted successfully",
        data: null,
    });
});
