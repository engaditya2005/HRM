"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShiftController = void 0;
const http_status_1 = __importDefault(require("http-status"));
const catchAsync_1 = require("../../utils/catchAsync");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const shift_service_1 = require("./shift.service");
class ShiftController {
}
exports.ShiftController = ShiftController;
_a = ShiftController;
ShiftController.createShift = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const payload = req.body;
    const ctx = req.tenantContext;
    const shift = await shift_service_1.ShiftService.createShift(ctx, payload);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.CREATED,
        success: true,
        message: "Shift created successfully",
        data: shift,
    });
});
ShiftController.getAllShifts = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { page, limit, search, company, branch, isActive } = req.query;
    const ctx = req.tenantContext;
    const filter = {};
    // Tenant scoping is enforced in the repository/service layer.
    // SUPER_ADMIN can optionally filter by a specific tenant.
    if (ctx.role === "SUPER_ADMIN" && company) {
        filter.company = company;
    }
    if (branch && ctx.role === "SUPER_ADMIN")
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
    const result = await shift_service_1.ShiftService.getAllShifts(ctx, filter, {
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
    const { id } = req.params;
    const ctx = req.tenantContext;
    const shiftId = Array.isArray(id) ? id[0] : id;
    const shift = await shift_service_1.ShiftService.getShiftById(ctx, shiftId);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Shift fetched successfully",
        data: shift,
    });
});
ShiftController.updateShift = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { id } = req.params;
    const payload = req.body;
    const ctx = req.tenantContext;
    const shiftId = Array.isArray(id) ? id[0] : id;
    const shift = await shift_service_1.ShiftService.updateShift(ctx, shiftId, payload);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Shift updated successfully",
        data: shift,
    });
});
ShiftController.deleteShift = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { id } = req.params;
    const ctx = req.tenantContext;
    const shiftId = Array.isArray(id) ? id[0] : id;
    await shift_service_1.ShiftService.deleteShift(ctx, shiftId);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Shift deleted successfully",
        data: null,
    });
});
ShiftController.toggleShiftStatus = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { id } = req.params;
    const { isActive } = req.body;
    const ctx = req.tenantContext;
    const shiftId = Array.isArray(id) ? id[0] : id;
    const shift = await shift_service_1.ShiftService.toggleShiftStatus(ctx, shiftId, isActive);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: `Shift ${isActive ? "activated" : "deactivated"} successfully`,
        data: shift,
    });
});
ShiftController.getShiftDropdown = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const ctx = req.tenantContext;
    const branchQuery = req.query.branch;
    const rawBranch = Array.isArray(branchQuery) ? branchQuery[0] : branchQuery;
    const finalBranchId = typeof rawBranch === "string" ? rawBranch : undefined;
    const filter = {};
    if ((ctx.role === "SUPER_ADMIN" || ctx.role === "ADMIN") && finalBranchId) {
        filter.branch = finalBranchId;
    }
    const shifts = await shift_service_1.ShiftService.getShiftDropdown(ctx, filter);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Shift dropdown fetched successfully",
        data: shifts,
    });
});
