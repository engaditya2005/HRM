"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeaveTypeController = void 0;
const catchAsync_1 = require("../../utils/catchAsync");
const leaveType_service_1 = require("./leaveType.service");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const http_status_1 = __importDefault(require("http-status"));
const AppError_1 = __importDefault(require("../../errors/AppError"));
const axios_1 = require("axios");
class LeaveTypeController {
}
exports.LeaveTypeController = LeaveTypeController;
_a = LeaveTypeController;
/* =============================
        CREATE LEAVE TYPE
   ============================= */
LeaveTypeController.createLeaveType = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;
    const leaveType = await leaveType_service_1.LeaveTypeService.createLeaveType({ ...payload, company: loggedInUser.company }, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.CREATED,
        success: true,
        message: "Leave type created and assigned to all employees successfully",
        data: leaveType,
    });
});
/* =============================
        GET ALL LEAVE TYPES
   ============================= */
LeaveTypeController.getAllLeaveTypes = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { status } = req.query;
    const loggedInUser = res.locals.user;
    const filter = {};
    if (loggedInUser.role !== "SUPER_ADMIN") {
        filter.company = loggedInUser.company;
    }
    if (status)
        filter.status = status;
    const result = await leaveType_service_1.LeaveTypeService.getAllLeaveTypes(filter, {
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 100,
    });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Leave types fetched successfully",
        data: result,
    });
});
/* =============================
        GET LEAVE TYPE BY ID
   ============================= */
LeaveTypeController.getLeaveTypeById = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    const leaveType = await leaveType_service_1.LeaveTypeService.getLeaveTypeById(id);
    // Tenant isolation
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_b = leaveType.company) === null || _b === void 0 ? void 0 : _b.toString()) !== ((_c = loggedInUser.company) === null || _c === void 0 ? void 0 : _c.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Leave type fetched successfully",
        data: leaveType,
    });
});
/* =============================
        UPDATE LEAVE TYPE
   ============================= */
LeaveTypeController.updateLeaveType = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { id } = req.params;
    const payload = req.body;
    const leaveType = await leaveType_service_1.LeaveTypeService.updateLeaveType(id, payload);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Leave type updated successfully",
        data: leaveType,
    });
});
/* =============================
        DELETE LEAVE TYPE
   ============================= */
LeaveTypeController.deleteLeaveType = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { id } = req.params;
    await leaveType_service_1.LeaveTypeService.deleteLeaveType(id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Leave type deleted successfully",
        data: null,
    });
});
/* =============================
     MANUALLY ASSIGN EMPLOYEES
   ============================= */
LeaveTypeController.assignToEmployees = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { id } = req.params;
    const result = await leaveType_service_1.LeaveTypeService.manualAssign(id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: `Leave type assigned to ${result.assignedCount} employees`,
        data: result,
    });
});
