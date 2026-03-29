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

    const leaveType = await LeaveTypeService.createLeaveType(
      { ...payload, company: loggedInUser.company },
      loggedInUser._id
    );

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Leave type created and assigned to all employees successfully",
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
