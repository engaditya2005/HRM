"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AttendanceController = void 0;
const catchAsync_1 = require("../../utils/catchAsync");
const attendance_service_1 = require("./attendance.service");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const http_status_1 = __importDefault(require("http-status"));
const AppError_1 = __importDefault(require("../../errors/AppError"));
const axios_1 = require("axios");
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const timezone_1 = require("../../utils/timezone");
const getTimeZoneOffsetMinutes = (date, timeZone) => {
    const utc = new Date(date.toLocaleString("en-US", { timeZone: "UTC" }));
    const tz = new Date(date.toLocaleString("en-US", { timeZone }));
    return (utc.getTime() - tz.getTime()) / 60000;
};
const zonedDateTimeToUtc = (year, month, day, hour, minute, second, ms, timeZone) => {
    const dateUtc = new Date(Date.UTC(year, month - 1, day, hour, minute, second, ms));
    const offsetMinutes = getTimeZoneOffsetMinutes(dateUtc, timeZone);
    return new Date(dateUtc.getTime() + offsetMinutes * 60000);
};
class AttendanceController {
}
exports.AttendanceController = AttendanceController;
_a = AttendanceController;
AttendanceController.manualCheckIn = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { employee: employeeId } = req.body;
    const loggedInUser = res.locals.user;
    const employee = await employee_model_1.default.findById(employeeId);
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
    }
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        employee.company.toString() !== ((_b = loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    if ((loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
        ((_c = employee.branch) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.branch) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You can only mark attendance for your branch");
    }
    const attendance = await attendance_service_1.AttendanceService.checkIn({ checkInMethod: "Manual" }, employee._id, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Manual check-in successful",
        data: attendance,
    });
});
AttendanceController.manualCheckOut = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { employee: employeeId } = req.body;
    const loggedInUser = res.locals.user;
    const employee = await employee_model_1.default.findById(employeeId);
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
    }
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        employee.company.toString() !== ((_b = loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    if ((loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
        ((_c = employee.branch) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.branch) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You can only mark attendance for your branch");
    }
    const attendance = await attendance_service_1.AttendanceService.checkOut({ checkOutMethod: "Manual" }, employee._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Manual check-out successful",
        data: attendance,
    });
});
AttendanceController.checkIn = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;
    const employee = await employee_model_1.default.findOne({ user: loggedInUser._id });
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }
    const attendance = await attendance_service_1.AttendanceService.checkIn(payload, employee._id, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Checked in successfully",
        data: attendance,
    });
});
AttendanceController.checkOut = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;
    const employee = await employee_model_1.default.findOne({ user: loggedInUser._id });
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }
    const attendance = await attendance_service_1.AttendanceService.checkOut(payload, employee._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Checked out successfully",
        data: attendance,
    });
});
AttendanceController.getTodayAttendance = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const loggedInUser = res.locals.user;
    const employee = await employee_model_1.default.findOne({ user: loggedInUser._id });
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }
    const attendance = await attendance_service_1.AttendanceService.getTodayAttendance(employee._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Today's attendance fetched successfully",
        data: attendance,
    });
});
AttendanceController.getAttendanceByDateRange = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b;
    const { startDate, endDate, page, limit, employee, branch, status, department } = req.query;
    const loggedInUser = res.locals.user;
    const filter = {};
    if (loggedInUser.role !== "SUPER_ADMIN") {
        filter.company = loggedInUser.company;
    }
    if (employee)
        filter.employee = employee;
    if (loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) {
        filter.branch = loggedInUser.branch;
        if (employee)
            filter.employee = employee;
    }
    else if (loggedInUser.role === "ADMIN") {
        // If branch is provided, filter by it. If not, only show company-level (no branch)
        if (branch) {
            filter.branch = branch;
        }
        else {
            filter.branch = { $in: [null, undefined] };
        }
        if (employee)
            filter.employee = employee;
    }
    else {
        if (branch)
            filter.branch = branch;
        if (employee)
            filter.employee = employee;
    }
    // Role-based department restriction for sub-accounts
    if (!loggedInUser.allDepartmentsAccess && ((_b = loggedInUser.accessibleDepartments) === null || _b === void 0 ? void 0 : _b.length) > 0) {
        const deptEmployees = await employee_model_1.default.find({
            company: loggedInUser.company,
            department: { $in: loggedInUser.accessibleDepartments },
            isDeleted: false,
        })
            .select("_id")
            .lean();
        const empIds = deptEmployees.map((e) => e._id);
        if (employee) {
            if (!empIds.map((id) => id.toString()).includes(employee.toString())) {
                filter.employee = { $in: [] };
            }
            else {
                filter.employee = employee;
            }
        }
        else {
            filter.employee = { $in: empIds };
        }
    }
    if (status)
        filter.status = status;
    if (department)
        filter.department = department;
    const parseDate = (dateStr) => {
        const parts = dateStr.split("-");
        if (parts.length === 3) {
            // Handle YYYY-MM-DD
            if (parts[0].length === 4)
                return { y: Number(parts[0]), m: Number(parts[1]), d: Number(parts[2]) };
            // Handle DD-MM-YYYY
            if (parts[2].length === 4)
                return { y: Number(parts[2]), m: Number(parts[1]), d: Number(parts[0]) };
        }
        return { y: 0, m: 0, d: 0 };
    };
    const sDate = parseDate(String(startDate));
    const eDate = parseDate(String(endDate));
    const timeZone = (0, timezone_1.getDefaultTimeZone)();
    const start = zonedDateTimeToUtc(sDate.y, sDate.m, sDate.d, 0, 0, 0, 0, timeZone);
    const end = zonedDateTimeToUtc(eDate.y, eDate.m, eDate.d, 23, 59, 59, 999, timeZone);
    // Ensure branch and company are properly typed as ObjectIds
    if (filter.branch && typeof filter.branch === 'string') {
        filter.branch = new employee_model_1.default.db.base.Types.ObjectId(filter.branch);
    }
    if (filter.company && typeof filter.company === 'string') {
        filter.company = new employee_model_1.default.db.base.Types.ObjectId(filter.company);
    }
    if (filter.employee && typeof filter.employee === 'string') {
        filter.employee = new employee_model_1.default.db.base.Types.ObjectId(filter.employee);
    }
    if (filter.department && typeof filter.department === 'string') {
        filter.department = new employee_model_1.default.db.base.Types.ObjectId(filter.department);
    }
    console.log("[Attendance DEBUG] Final Filter:", JSON.stringify(filter, null, 2));
    console.log("[Attendance DEBUG] UTC Range:", start.toISOString(), "to", end.toISOString());
    const result = await attendance_service_1.AttendanceService.getAttendanceByDateRange(filter, start, end, {
        page: Number(page) || 1,
        limit: Number(limit) || 31,
    });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Attendance fetched successfully",
        data: result,
    });
});
AttendanceController.triggerAttendanceCheck = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { daysAgo } = req.query;
    const { runAttendanceCheck } = require("../../jobs/attendance.cron");
    const result = await runAttendanceCheck(Number(daysAgo) || 1);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: `Attendance check completed. ${result.markedCount} absent records created.`,
        data: result,
    });
});
AttendanceController.getMyAttendance = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { month, year } = req.query;
    const loggedInUser = res.locals.user;
    const employee = await employee_model_1.default.findOne({ user: loggedInUser._id });
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }
    const currentDate = new Date();
    const monthNum = month ? Number(month) : currentDate.getMonth() + 1;
    const yearNum = year ? Number(year) : currentDate.getFullYear();
    const result = await attendance_service_1.AttendanceService.getEmployeeAttendance(employee._id, monthNum, yearNum);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "My attendance fetched successfully",
        data: result,
    });
});
AttendanceController.getEmployeeAttendance = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { id } = req.params;
    const { month, year } = req.query;
    const loggedInUser = res.locals.user;
    const employee = await employee_model_1.default.findById(id);
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
    }
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        employee.company.toString() !== ((_b = loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    if ((loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
        ((_c = employee.branch) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.branch) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You can only view your branch attendance");
    }
    const currentDate = new Date();
    const monthNum = month ? Number(month) : currentDate.getMonth() + 1;
    const yearNum = year ? Number(year) : currentDate.getFullYear();
    const result = await attendance_service_1.AttendanceService.getEmployeeAttendance(employee._id, monthNum, yearNum);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Employee attendance fetched successfully",
        data: result,
    });
});
AttendanceController.markAttendance = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const payload = req.body;
    const loggedInUser = res.locals.user;
    const employee = await employee_model_1.default.findById(payload.employee);
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
    }
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        employee.company.toString() !== ((_b = loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    if ((loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
        ((_c = employee.branch) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.branch) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You can only mark attendance for your branch");
    }
    payload.company = employee.company;
    payload.branch = employee.branch;
    const attendance = await attendance_service_1.AttendanceService.markAttendance(payload, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Attendance marked successfully",
        data: attendance,
    });
});
AttendanceController.regularizeAttendance = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { id } = req.params;
    const payload = req.body;
    const loggedInUser = res.locals.user;
    const attendance = await attendance_service_1.AttendanceService.regularizeAttendance(id, payload, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Attendance regularized successfully",
        data: attendance,
    });
});
AttendanceController.getAttendanceStats = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { date } = req.query;
    const loggedInUser = res.locals.user;
    const companyId = loggedInUser.role === "SUPER_ADMIN" ? req.query.company : loggedInUser.company;
    if (!companyId) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Company is required");
    }
    const targetDate = date ? new Date(date) : new Date();
    const stats = await attendance_service_1.AttendanceService.getAttendanceStats(companyId, targetDate);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Attendance stats fetched successfully",
        data: stats,
    });
});
