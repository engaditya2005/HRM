"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeaveController = void 0;
const catchAsync_1 = require("../../utils/catchAsync");
const leave_service_1 = require("./leave.service");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const http_status_1 = __importDefault(require("http-status"));
const AppError_1 = __importDefault(require("../../errors/AppError"));
const axios_1 = require("axios");
const employee_model_1 = __importDefault(require("../employee/employee.model"));
class LeaveController {
}
exports.LeaveController = LeaveController;
_a = LeaveController;
/* =============================
        APPLY LEAVE
   ============================= */
LeaveController.applyLeave = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;
    const employee = await employee_model_1.default.findOne({ user: loggedInUser._id });
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }
    const leave = await leave_service_1.LeaveService.applyLeave(payload, employee._id, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.CREATED,
        success: true,
        message: "Leave applied successfully",
        data: leave,
    });
});
/* =============================
        GET ALL LEAVES
   ============================= */
LeaveController.getAllLeaves = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { page, limit, status, leaveType, employee, startDate, endDate } = req.query;
    const loggedInUser = res.locals.user;
    const filter = {};
    // Tenant isolation
    if (loggedInUser.role !== "SUPER_ADMIN") {
        filter.company = loggedInUser.company;
    }
    if (loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) {
        filter.branch = loggedInUser.branch;
    }
    if (status)
        filter.status = status;
    if (leaveType)
        filter.leaveType = leaveType;
    if (employee)
        filter.employee = employee;
    if (startDate && endDate) {
        filter.startDate = {
            $gte: new Date(startDate),
            $lte: new Date(endDate),
        };
    }
    const result = await leave_service_1.LeaveService.getAllLeaves(filter, {
        page: Number(page) || 1,
        limit: Number(limit) || 10,
    });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Leaves fetched successfully",
        data: result,
    });
});
/* =============================
        GET MY LEAVES
   ============================= */
LeaveController.getMyLeaves = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { year } = req.query;
    const loggedInUser = res.locals.user;
    const employee = await employee_model_1.default.findOne({ user: loggedInUser._id });
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }
    const leaves = await leave_service_1.LeaveService.getEmployeeLeaves(employee._id, year ? Number(year) : undefined);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "My leaves fetched successfully",
        data: leaves,
    });
});
/* =============================
        GET MY LEAVE BALANCE
   ============================= */
LeaveController.getMyLeaveBalance = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const loggedInUser = res.locals.user;
    const { year } = req.query;
    const employee = await employee_model_1.default.findOne({ user: loggedInUser._id });
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }
    const balance = await leave_service_1.LeaveService.getLeaveBalance(employee._id, year ? Number(year) : undefined);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Leave balance fetched successfully",
        data: balance,
    });
});
/* =============================
        GET LEAVE BY ID
   ============================= */
LeaveController.getLeaveById = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d, _e, _f, _g;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    const leave = await leave_service_1.LeaveService.getLeaveById(id);
    // Tenant isolation
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = leave.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    if ((loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
        ((_f = (_e = leave.branch) === null || _e === void 0 ? void 0 : _e._id) === null || _f === void 0 ? void 0 : _f.toString()) !== ((_g = loggedInUser.branch) === null || _g === void 0 ? void 0 : _g.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You can only access leaves from your branch");
    }
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Leave fetched successfully",
        data: leave,
    });
});
/* =============================
        APPROVE LEAVE
   ============================= */
LeaveController.approveLeave = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { id } = req.params;
    const { comment } = req.body;
    const loggedInUser = res.locals.user;
    const existingLeave = await leave_service_1.LeaveService.getLeaveById(id);
    // Tenant isolation
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = existingLeave.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    const leave = await leave_service_1.LeaveService.approveLeave(id, loggedInUser._id, comment);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Leave approved successfully",
        data: leave,
    });
});
/* =============================
        REJECT LEAVE
   ============================= */
LeaveController.rejectLeave = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { id } = req.params;
    const { rejectionReason } = req.body;
    const loggedInUser = res.locals.user;
    if (!rejectionReason || rejectionReason.trim().length < 5) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Rejection reason is required (min 5 characters)");
    }
    const existingLeave = await leave_service_1.LeaveService.getLeaveById(id);
    // Tenant isolation
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = existingLeave.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    const leave = await leave_service_1.LeaveService.rejectLeave(id, rejectionReason, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Leave rejected successfully",
        data: leave,
    });
});
/* =============================
        CANCEL LEAVE
   ============================= */
LeaveController.cancelLeave = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c;
    const { id } = req.params;
    const { cancellationReason } = req.body;
    const loggedInUser = res.locals.user;
    const existingLeave = await leave_service_1.LeaveService.getLeaveById(id);
    // Check if user owns this leave or is admin
    const employee = await employee_model_1.default.findOne({ user: loggedInUser._id });
    const isOwner = employee &&
        ((_c = (_b = existingLeave.employee) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) === employee._id.toString();
    if (!isOwner &&
        loggedInUser.role !== "SUPER_ADMIN" &&
        loggedInUser.role !== "ADMIN") {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You can only cancel your own leave requests");
    }
    const leave = await leave_service_1.LeaveService.cancelLeave(id, cancellationReason || "Cancelled by user", loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Leave cancelled successfully",
        data: leave,
    });
});
/* =============================
        GET PENDING LEAVES COUNT
   ============================= */
LeaveController.getPendingLeavesCount = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const loggedInUser = res.locals.user;
    const companyId = loggedInUser.role === "SUPER_ADMIN"
        ? req.query.company
        : loggedInUser.company;
    if (!companyId) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Company is required");
    }
    const count = await leave_service_1.LeaveService.getPendingLeavesCount(companyId, loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)
        ? loggedInUser.branch
        : undefined);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Pending leaves count fetched successfully",
        data: { count },
    });
});
/* =============================
        GET LEAVE STATS
   ============================= */
LeaveController.getLeaveStats = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { year } = req.query;
    const loggedInUser = res.locals.user;
    const companyId = loggedInUser.role === "SUPER_ADMIN"
        ? req.query.company
        : loggedInUser.company;
    if (!companyId) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Company is required");
    }
    const stats = await leave_service_1.LeaveService.getLeaveStats(companyId, year ? Number(year) : undefined, loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)
        ? loggedInUser.branch
        : undefined);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Leave stats fetched successfully",
        data: stats,
    });
});
