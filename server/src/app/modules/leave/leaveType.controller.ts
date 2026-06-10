import Tenant from "../tenant/tenant.model";
import { catchAsync } from "../../utils/catchAsync";
import { LeaveTypeService } from "./leaveType.service";
import sendResponse from "../../utils/sendResponse";
import httpStatus from "http-status";
import AppError from "../../errors/AppError";
import { HttpStatusCode } from "axios";

export class LeaveTypeController {
  /* =============================
          CREATE LEAVE TYPE
     ============================= */
  static createLeaveType = catchAsync(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;

    const createPayload: Record<string, any> = {
      ...payload,
      company: loggedInUser.company || payload.company || req.tenantContext?.tenantId,
    };

    if (!createPayload.company) {
      const defaultTenant = await Tenant.findOne({ isActive: true, isDeleted: false });
      if (defaultTenant) {
        createPayload.company = defaultTenant._id;
      }
    }

    // Branch Admin / HR / Junior Admin → branch-level leave type
    if (
      (loggedInUser.role === "BRANCH_ADMIN" ||
        loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "HR") &&
      loggedInUser.branch
    ) {
      createPayload.branch = loggedInUser.branch;
    }
    // Company ADMIN → company-level leave type (no branch)

    const leaveType = await LeaveTypeService.createLeaveType(
      createPayload,
      loggedInUser._id
    );

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Leave type created and assigned to employees successfully",
      data: leaveType,
    });
  });

  /* =============================
          GET ALL LEAVE TYPES
     ============================= */
  static getAllLeaveTypes = catchAsync(async (req, res) => {
    const { status } = req.query;
    const loggedInUser = res.locals.user;

    const filter: Record<string, any> = {};

    if (loggedInUser.role !== "SUPER_ADMIN") {
      filter.company = loggedInUser.company;
    }

    // Branch Admin / HR / Junior Admin → only see their branch's leave types
    if (
      (loggedInUser.role === "BRANCH_ADMIN" ||
        loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "HR") &&
      loggedInUser.branch
    ) {
      filter.branch = loggedInUser.branch;
    } else if (loggedInUser.role === "ADMIN") {
      // Company Admin → only see company-level leave types (branch = null)
      filter.branch = null;
    } else if (loggedInUser.role === "EMPLOYEE") {
      // Employee → see leave types for their branch (or company-level if no branch)
      filter.branch = loggedInUser.branch || null;
    }

    if (status) filter.status = status;

    const result = await LeaveTypeService.getAllLeaveTypes(filter, {
      page: Number(req.query.page) || 1,
      limit: Number(req.query.limit) || 100,
    });

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Leave types fetched successfully",
      data: result,
    });
  });

  /* =============================
          GET LEAVE TYPE BY ID
     ============================= */
  static getLeaveTypeById = catchAsync(async (req, res) => {
    const { id } = req.params;
    const loggedInUser = res.locals.user;

    const leaveType = await LeaveTypeService.getLeaveTypeById(id as string);

    // Tenant isolation
    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      (leaveType as any).company?.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Leave type fetched successfully",
      data: leaveType,
    });
  });

  /* =============================
          UPDATE LEAVE TYPE
     ============================= */
  static updateLeaveType = catchAsync(async (req, res) => {
    const { id } = req.params;
    const payload = req.body;

    const leaveType = await LeaveTypeService.updateLeaveType(id as string, payload);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Leave type updated successfully",
      data: leaveType,
    });
  });

  /* =============================
          DELETE LEAVE TYPE
     ============================= */
  static deleteLeaveType = catchAsync(async (req, res) => {
    const { id } = req.params;

    await LeaveTypeService.deleteLeaveType(id as string);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Leave type deleted successfully",
      data: null,
    });
  });

  /* =============================
       MANUALLY ASSIGN EMPLOYEES
     ============================= */
  static assignToEmployees = catchAsync(async (req, res) => {
    const { id } = req.params;

    const result = await LeaveTypeService.manualAssign(id as string);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: `Leave type assigned to ${result.assignedCount} employees`,
      data: result,
    });
  });
}
