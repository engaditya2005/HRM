"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BreakShiftController = void 0;
const catchAsync_1 = require("../../utils/catchAsync");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const http_status_1 = __importDefault(require("http-status"));
const AppError_1 = __importDefault(require("../../errors/AppError"));
const axios_1 = require("axios");
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const attendancePunch_model_1 = __importDefault(require("./attendancePunch.model"));
const breakShift_service_1 = require("./breakShift.service");
const mongoose_1 = require("mongoose");
class BreakShiftController {
}
exports.BreakShiftController = BreakShiftController;
_a = BreakShiftController;
/* =============================
    EMPLOYEE: PUNCH IN / OUT
   ============================= */
BreakShiftController.punch = (0, catchAsync_1.catchAsync)(async (req, res, next) => {
    const loggedInUser = res.locals.user;
    // Only EMPLOYEE role can self-punch
    const employee = await employee_model_1.default.findOne({ user: loggedInUser._id });
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }
    const { location, method } = req.body;
    const result = await breakShift_service_1.BreakShiftService.punch(employee._id, loggedInUser._id, { location, method });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: result.message,
        data: result,
    });
});
/* =============================
    EMPLOYEE: GET TODAY'S PUNCHES
   ============================= */
BreakShiftController.getTodayPunches = (0, catchAsync_1.catchAsync)(async (req, res, next) => {
    const loggedInUser = res.locals.user;
    const employee = await employee_model_1.default.findOne({ user: loggedInUser._id });
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }
    const summary = await breakShift_service_1.BreakShiftService.getTodayPunches(employee._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Today's punch summary fetched",
        data: summary,
    });
});
/* =============================
    EMPLOYEE: GET PUNCHES BY DATE
   ============================= */
BreakShiftController.getPunchesByDate = (0, catchAsync_1.catchAsync)(async (req, res, next) => {
    const loggedInUser = res.locals.user;
    const { date } = req.query;
    const employee = await employee_model_1.default.findOne({ user: loggedInUser._id });
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }
    const targetDate = date ? new Date(date) : new Date();
    const summary = await breakShift_service_1.BreakShiftService.getPunchesByDate(employee._id, targetDate);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Punch summary fetched",
        data: summary,
    });
});
/* =============================
    ADMIN: GET PUNCH HISTORY
   ============================= */
BreakShiftController.getPunchHistory = (0, catchAsync_1.catchAsync)(async (req, res, next) => {
    const loggedInUser = res.locals.user;
    const { employeeId, startDate, endDate, page, limit } = req.query;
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
    if (employeeId)
        filter.employee = new mongoose_1.Types.ObjectId(employeeId);
    if (startDate || endDate) {
        filter.date = {};
        if (startDate) {
            const s = new Date(startDate);
            s.setHours(0, 0, 0, 0);
            filter.date.$gte = s;
        }
        if (endDate) {
            const e = new Date(endDate);
            e.setHours(23, 59, 59, 999);
            filter.date.$lte = e;
        }
    }
    const result = await breakShift_service_1.BreakShiftService.getPunchHistory(filter, {
        page: Number(page) || 1,
        limit: Number(limit) || 50,
    });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Punch history fetched",
        data: result,
    });
});
/* =============================
    ADMIN: MANUAL PUNCH (ADD)
   ============================= */
BreakShiftController.adminAddPunch = (0, catchAsync_1.catchAsync)(async (req, res, next) => {
    var _b, _c, _d;
    const loggedInUser = res.locals.user;
    const { employeeId, date, timestamp, type, reason, location } = req.body;
    // Company isolation check
    if (loggedInUser.role !== "SUPER_ADMIN") {
        const emp = await employee_model_1.default.findById(employeeId).lean();
        if (!emp ||
            emp.company.toString() !== ((_b = loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
        }
        // Branch admin → only their branch
        if ((loggedInUser.role === "JUNIOR_ADMIN" ||
            loggedInUser.role === "BRANCH_ADMIN") &&
            ((_c = emp.branch) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.branch) === null || _d === void 0 ? void 0 : _d.toString())) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You can only manage punches for your branch");
        }
    }
    const punch = await breakShift_service_1.BreakShiftService.adminAddPunch(new mongoose_1.Types.ObjectId(employeeId), new Date(date), new Date(timestamp), type, loggedInUser._id, reason || "Admin manual entry", location);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.CREATED,
        success: true,
        message: "Punch added manually",
        data: punch,
    });
});
/* =============================
    ADMIN: CORRECT A PUNCH TIMESTAMP
   ============================= */
BreakShiftController.adminCorrectPunch = (0, catchAsync_1.catchAsync)(async (req, res, next) => {
    var _b;
    const { id } = req.params;
    const { timestamp, reason } = req.body;
    const loggedInUser = res.locals.user;
    // Verify punch belongs to admin's company
    const punch = await attendancePunch_model_1.default.findById(id).lean();
    if (!punch) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Not Found", "Punch not found");
    }
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        punch.company.toString() !== ((_b = loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    const updated = await breakShift_service_1.BreakShiftService.adminCorrectPunch(id, new Date(timestamp), reason || "Admin correction", loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Punch corrected successfully",
        data: updated,
    });
});
/* =============================
    ADMIN: DELETE A PUNCH
   ============================= */
BreakShiftController.adminDeletePunch = (0, catchAsync_1.catchAsync)(async (req, res, next) => {
    var _b;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    const punch = await attendancePunch_model_1.default.findById(id).lean();
    if (!punch) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Not Found", "Punch not found");
    }
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        punch.company.toString() !== ((_b = loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    const result = await breakShift_service_1.BreakShiftService.adminDeletePunch(id, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: result.message,
        data: null,
    });
});
