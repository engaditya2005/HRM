"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShiftController = void 0;
const http_status_1 = __importDefault(require("http-status"));
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
const catchAsync_1 = require("../../utils/catchAsync");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const shift_service_1 = require("./shift.service");
class ShiftController {
}
exports.ShiftController = ShiftController;
_a = ShiftController;
ShiftController.createShift = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;
    if (loggedInUser.role !== "SUPER_ADMIN") {
        payload.company = loggedInUser.company;
        if (loggedInUser.role === "ADMIN") {
            payload.branch = null;
        }
        else {
            payload.branch = loggedInUser.branch;
        }
    }
    if (!payload.company) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Company is required");
    }
    const shift = await shift_service_1.ShiftService.createShift(payload, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.CREATED,
        success: true,
        message: "Shift created successfully",
        data: shift,
    });
});
ShiftController.getAllShifts = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { page, limit, search, company, branch, isActive } = req.query;
    const loggedInUser = res.locals.user;
    const filter = {};
    if (loggedInUser.role !== "SUPER_ADMIN") {
        filter.company = loggedInUser.company;
        if (loggedInUser.role === "ADMIN") {
            filter.branch = null;
        }
        else {
            filter.branch = loggedInUser.branch || "000000000000000000000000";
        }
    }
    else if (company) {
        filter.company = company;
    }
    if (branch && loggedInUser.role === "SUPER_ADMIN")
        filter.branch = branch;
    if (isActive !== undefined) {
        filter.isActive = isActive === "true";
    }
    if (search) {
        filter.$or = [
            { name: { $regex: search, $options: "i" } },
            { code: { $regex: search, $options: "i" } },
        ];
    }
    const result = await shift_service_1.ShiftService.getAllShifts(filter, {
        page: Number(page) || 1,
        limit: Number(limit) || 10,
    });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Shifts fetched successfully",
        data: result,
    });
});
ShiftController.getShiftById = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    const shiftId = Array.isArray(id) ? id[0] : id;
    const shift = await shift_service_1.ShiftService.getShiftById(shiftId);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = shift.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot access this shift");
    }
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Shift fetched successfully",
        data: shift,
    });
});
ShiftController.updateShift = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { id } = req.params;
    const payload = req.body;
    const loggedInUser = res.locals.user;
    const shiftId = Array.isArray(id) ? id[0] : id;
    const existingShift = await shift_service_1.ShiftService.getShiftById(shiftId);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = existingShift.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot update this shift");
    }
    const shift = await shift_service_1.ShiftService.updateShift(shiftId, payload);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Shift updated successfully",
        data: shift,
    });
});
ShiftController.deleteShift = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    const shiftId = Array.isArray(id) ? id[0] : id;
    const existingShift = await shift_service_1.ShiftService.getShiftById(shiftId);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = existingShift.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot delete this shift");
    }
    await shift_service_1.ShiftService.deleteShift(shiftId);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Shift deleted successfully",
        data: null,
    });
});
ShiftController.toggleShiftStatus = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { id } = req.params;
    const { isActive } = req.body;
    const loggedInUser = res.locals.user;
    const shiftId = Array.isArray(id) ? id[0] : id;
    const existingShift = await shift_service_1.ShiftService.getShiftById(shiftId);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = existingShift.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot update this shift");
    }
    const shift = await shift_service_1.ShiftService.toggleShiftStatus(shiftId, isActive);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: `Shift ${isActive ? "activated" : "deactivated"} successfully`,
        data: shift,
    });
});
ShiftController.getShiftDropdown = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b;
    const loggedInUser = res.locals.user;
    const companyQuery = req.query.company;
    const branchQuery = req.query.branch;
    const companyId = Array.isArray(companyQuery)
        ? companyQuery[0]
        : companyQuery || loggedInUser.company;
    const rawBranch = Array.isArray(branchQuery) ? branchQuery[0] : branchQuery;
    let finalBranchId = typeof rawBranch === "string" ? rawBranch : undefined;
    const filter = { company: companyId };
    if (loggedInUser.role === "ADMIN") {
        filter.branch = null; // Force company-wide shifts only
    }
    else if (loggedInUser.role !== "SUPER_ADMIN") {
        filter.branch = loggedInUser.branch || "000000000000000000000000";
    }
    else if (finalBranchId) {
        filter.branch = finalBranchId;
    }
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        (companyId === null || companyId === void 0 ? void 0 : companyId.toString()) !== ((_b = loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    const shifts = await shift_service_1.ShiftService.getShiftDropdown(filter);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Shift dropdown fetched successfully",
        data: shifts,
    });
});
