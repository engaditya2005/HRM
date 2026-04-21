import httpStatus from "http-status";
import { HttpStatusCode } from "axios";
import AppError from "../../errors/AppError";
import { catchAsync } from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { ShiftService } from "./shift.service";
import type { ITenantContext } from "../../../shared/interfaces/tenant-context.interface";

export class ShiftController {
  static createShift = catchAsync(async (req, res) => {
    const payload = req.body;
    const ctx = req.tenantContext as ITenantContext;

    const shift = await ShiftService.createShift(ctx, payload);

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Shift created successfully",
      data: shift,
    });
  });

  static getAllShifts = catchAsync(async (req, res) => {
    const { page, limit, search, company, branch, isActive } = req.query;
    const ctx = req.tenantContext as ITenantContext;

    const filter: Record<string, unknown> = {};

    // Tenant scoping is enforced in the repository/service layer.
    // SUPER_ADMIN can optionally filter by a specific tenant.
    if (ctx.role === "SUPER_ADMIN" && company) {
      filter.company = company;
    }

    if (branch && ctx.role === "SUPER_ADMIN") filter.branch = branch;
    if (isActive !== undefined) {
      filter.isActive = isActive === "true";
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { code: { $regex: search, $options: "i" } },
      ];
    }

    const result = await ShiftService.getAllShifts(ctx, filter, {
      page: Number(page) || 1,
      limit: Number(limit) || 10,
    });

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Shifts fetched successfully",
      data: result,
    });
  });

  static getShiftById = catchAsync(async (req, res) => {
    const { id } = req.params;
    const ctx = req.tenantContext as ITenantContext;
    const shiftId = Array.isArray(id) ? id[0] : id;

    const shift = await ShiftService.getShiftById(ctx, shiftId);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Shift fetched successfully",
      data: shift,
    });
  });

  static updateShift = catchAsync(async (req, res) => {
    const { id } = req.params;
    const payload = req.body;
    const ctx = req.tenantContext as ITenantContext;
    const shiftId = Array.isArray(id) ? id[0] : id;

    const shift = await ShiftService.updateShift(ctx, shiftId, payload);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Shift updated successfully",
      data: shift,
    });
  });

  static deleteShift = catchAsync(async (req, res) => {
    const { id } = req.params;
    const ctx = req.tenantContext as ITenantContext;
    const shiftId = Array.isArray(id) ? id[0] : id;

    await ShiftService.deleteShift(ctx, shiftId);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Shift deleted successfully",
      data: null,
    });
  });

  static toggleShiftStatus = catchAsync(async (req, res) => {
    const { id } = req.params;
    const { isActive } = req.body;
    const ctx = req.tenantContext as ITenantContext;
    const shiftId = Array.isArray(id) ? id[0] : id;

    const shift = await ShiftService.toggleShiftStatus(ctx, shiftId, isActive);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: `Shift ${isActive ? "activated" : "deactivated"} successfully`,
      data: shift,
    });
  });

  static getShiftDropdown = catchAsync(async (req, res) => {
    const ctx = req.tenantContext as ITenantContext;
    const branchQuery = req.query.branch;
    const rawBranch = Array.isArray(branchQuery) ? branchQuery[0] : branchQuery;
    const finalBranchId = typeof rawBranch === "string" ? rawBranch : undefined;

    const filter: Record<string, any> = {};
    if ((ctx.role === "SUPER_ADMIN" || ctx.role === "ADMIN") && finalBranchId) {
      filter.branch = finalBranchId;
    }

    const shifts = await ShiftService.getShiftDropdown(ctx, filter);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Shift dropdown fetched successfully",
      data: shifts,
    });
  });
}
