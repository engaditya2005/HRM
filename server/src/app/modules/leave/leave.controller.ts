import { catchAsync } from "../../utils/catchAsync";
import { LeaveService } from "./leave.service";
import sendResponse from "../../utils/sendResponse";
import httpStatus from "http-status";
import AppError from "../../errors/AppError";
import { HttpStatusCode } from "axios";
import Employee from "../employee/employee.model";
import { MonthClosingService } from "../monthClosing/monthClosing.service";
import { Types } from "mongoose";

export class LeaveController {
  /* =============================
          APPLY LEAVE
     ============================= */
  static applyLeave = catchAsync(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Employee profile not found!"
      );
    }

    // Month closing check
    const companyId = employee.company;
    if (companyId) {
      const isLocked = await MonthClosingService.isDateRangeLocked(
        new Types.ObjectId(companyId.toString()),
        new Date(payload.startDate),
        new Date(payload.endDate)
      );
      if (isLocked) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          "Cannot apply for leave because the selected date range falls inside a closed/locked month."
        );
      }
    }

    const leave = await LeaveService.applyLeave(
      payload,
      employee._id,
      loggedInUser._id
    );

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Leave applied successfully",
      data: leave,
    });
  });

  /* =============================
          GET ALL LEAVES
     ============================= */
  static getAllLeaves = catchAsync(async (req, res) => {
    const { page, limit, status, leaveType, employee, startDate, endDate } =
      req.query;
    const loggedInUser = res.locals.user;

    const filter: Record<string, any> = {};

    // Tenant isolation
    if (loggedInUser.role !== "SUPER_ADMIN") {
      filter.company = loggedInUser.company;
    }

    if (
      loggedInUser.role === "JUNIOR_ADMIN" ||
      loggedInUser.role === "BRANCH_ADMIN" ||
      (loggedInUser.role === "HR" && loggedInUser.branch)
    ) {
      filter.branch = loggedInUser.branch;
    }

    if (status) filter.status = status;
    if (leaveType) filter.leaveType = leaveType;
    if (employee) filter.employee = employee;

    if (startDate && endDate) {
      filter.startDate = {
        $gte: new Date(startDate as string),
        $lte: new Date(endDate as string),
      };
    }

    const result = await LeaveService.getAllLeaves(filter, {
      page: Number(page) || 1,
      limit: Number(limit) || 10,
    });

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Leaves fetched successfully",
      data: result,
    });
  });

  /* =============================
          GET MY LEAVES
     ============================= */
  static getMyLeaves = catchAsync(async (req, res) => {
    const { year } = req.query;
    const loggedInUser = res.locals.user;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Employee profile not found!"
      );
    }

    const leaves = await LeaveService.getEmployeeLeaves(
      employee._id,
      year ? Number(year) : undefined
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "My leaves fetched successfully",
      data: leaves,
    });
  });

  /* =============================
          GET MY LEAVE BALANCE
     ============================= */
  static getMyLeaveBalance = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const { year } = req.query;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Employee profile not found!"
      );
    }

    const balance = await LeaveService.getLeaveBalance(
      employee._id,
      year ? Number(year) : undefined
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Leave balance fetched successfully",
      data: balance,
    });
  });

  /* =============================
          GET EMPLOYEE LEAVE BALANCE (ADMIN)
     ============================= */
  static getEmployeeLeaveBalance = catchAsync(async (req, res) => {
    const { employeeId } = req.params;
    const { year } = req.query;

    const balance = await LeaveService.getLeaveBalance(
      employeeId as any,
      year ? Number(year) : undefined
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Employee leave balance fetched successfully",
      data: balance,
    });
  });

  /* =============================
          UPDATE LEAVE BALANCE (ADMIN)
     ============================= */
  static updateLeaveBalance = catchAsync(async (req, res) => {
    const { id } = req.params;
    const { totalLeaves, monthlyCap, monthWiseCaps } = req.body;
    const loggedInUser = res.locals.user;

    const balance = await LeaveService.updateLeaveBalance(
      id as any,
      totalLeaves,
      loggedInUser._id,
      monthlyCap,
      monthWiseCaps
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Leave balance updated successfully",
      data: balance,
    });
  });

  /* =============================
          GET LEAVE BY ID
     ============================= */
  static getLeaveById = catchAsync(async (req, res) => {
    const { id } = req.params;
    const loggedInUser = res.locals.user;

    const leave = await LeaveService.getLeaveById(id as any);

    // Tenant isolation
    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      (leave as any).company?._id?.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Forbidden",
        "Access denied"
      );
    }

    if (
      (loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
      (leave as any).branch?._id?.toString() !== loggedInUser.branch?.toString()
    ) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Forbidden",
        "You can only access leaves from your branch"
      );
    }

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Leave fetched successfully",
      data: leave,
    });
  });

  /* =============================
          APPROVE LEAVE
     ============================= */
  static approveLeave = catchAsync(async (req, res) => {
    const { id } = req.params;
    const { comment } = req.body;
    const loggedInUser = res.locals.user;

    const existingLeave = await LeaveService.getLeaveById(id as any);

    // Tenant isolation
    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      (existingLeave as any).company?._id?.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Forbidden",
        "Access denied"
      );
    }

    // Month closing check
    const companyId = (existingLeave as any).company?._id || (existingLeave as any).company;
    if (companyId) {
      const isLocked = await MonthClosingService.isDateRangeLocked(
        new Types.ObjectId(companyId.toString()),
        new Date(existingLeave.startDate),
        new Date(existingLeave.endDate)
      );
      if (isLocked) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          "Cannot approve leave because the leave period overlaps with a closed/locked month."
        );
      }
    }

    const leave = await LeaveService.approveLeave(
      id as any,
      loggedInUser._id,
      comment
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Leave approved successfully",
      data: leave,
    });
  });

  /* =============================
          REJECT LEAVE
     ============================= */
  static rejectLeave = catchAsync(async (req, res) => {
    const { id } = req.params;
    const { rejectionReason } = req.body;
    const loggedInUser = res.locals.user;

    if (!rejectionReason || rejectionReason.trim().length < 5) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Rejection reason is required (min 5 characters)"
      );
    }

    const existingLeave = await LeaveService.getLeaveById(id as any);

    // Tenant isolation
    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      (existingLeave as any).company?._id?.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Forbidden",
        "Access denied"
      );
    }

    // Month closing check
    const companyId = (existingLeave as any).company?._id || (existingLeave as any).company;
    if (companyId) {
      const isLocked = await MonthClosingService.isDateRangeLocked(
        new Types.ObjectId(companyId.toString()),
        new Date(existingLeave.startDate),
        new Date(existingLeave.endDate)
      );
      if (isLocked) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          "Cannot reject leave because the leave period overlaps with a closed/locked month."
        );
      }
    }

    const leave = await LeaveService.rejectLeave(
      id as any,
      rejectionReason,
      loggedInUser._id
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Leave rejected successfully",
      data: leave,
    });
  });

  /* =============================
          CANCEL LEAVE
     ============================= */
  static cancelLeave = catchAsync(async (req, res) => {
    const { id } = req.params;
    const { cancellationReason } = req.body;
    const loggedInUser = res.locals.user;

    const existingLeave = await LeaveService.getLeaveById(id as any);

    // Check if user owns this leave or is admin
    const employee = await Employee.findOne({ user: loggedInUser._id });
    const isOwner =
      employee &&
      (existingLeave as any).employee?._id?.toString() === employee._id.toString();

    if (
      !isOwner &&
      loggedInUser.role !== "SUPER_ADMIN" &&
      loggedInUser.role !== "ADMIN"
    ) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Forbidden",
        "You can only cancel your own leave requests"
      );
    }

    // Month closing check
    const companyId = (existingLeave as any).company?._id || (existingLeave as any).company;
    if (companyId) {
      const isLocked = await MonthClosingService.isDateRangeLocked(
        new Types.ObjectId(companyId.toString()),
        new Date(existingLeave.startDate),
        new Date(existingLeave.endDate)
      );
      if (isLocked) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          "Cannot cancel leave because the leave period overlaps with a closed/locked month."
        );
      }
    }

    const leave = await LeaveService.cancelLeave(
      id as any,
      cancellationReason || "Cancelled by user",
      loggedInUser._id
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Leave cancelled successfully",
      data: leave,
    });
  });

  /* =============================
          GET PENDING LEAVES COUNT
     ============================= */
  static getPendingLeavesCount = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;

    const companyId =
      loggedInUser.role === "SUPER_ADMIN"
        ? req.query.company
        : loggedInUser.company;

    if (!companyId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Company is required"
      );
    }

    const count = await LeaveService.getPendingLeavesCount(
      companyId as any,
      loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)
        ? loggedInUser.branch
        : undefined
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Pending leaves count fetched successfully",
      data: { count },
    });
  });

  /* =============================
          GET LEAVE STATS
     ============================= */
  static getLeaveStats = catchAsync(async (req, res) => {
    const { year } = req.query;
    const loggedInUser = res.locals.user;

    const companyId =
      loggedInUser.role === "SUPER_ADMIN"
        ? req.query.company
        : loggedInUser.company;

    if (!companyId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Company is required"
      );
    }

    const stats = await LeaveService.getLeaveStats(
      companyId as any,
      year ? Number(year) : undefined,
      loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)
        ? loggedInUser.branch
        : undefined
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Leave stats fetched successfully",
      data: stats,
    });
  });

  /* =============================
          ADMIN APPLY LEAVE ON BEHALF
     ============================= */
  static adminApplyLeave = catchAsync(async (req, res) => {
    const { employeeId } = req.params;
    const payload = req.body;
    const loggedInUser = res.locals.user;

    const employee = await Employee.findById(employeeId);
    if (!employee) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Employee not found!"
      );
    }

    // Auto-cancel overlapping LWP leaves for these dates
    if (payload.replaceLWP) {
      const startDate = new Date(payload.startDate);
      const endDate = new Date(payload.endDate);

      const overlappingLWP = await (await import("./leave.model")).default.find({
        employee: employeeId,
        status: { $in: ["Pending", "Approved"] },
        isLWP: true,
        $or: [{ startDate: { $lte: endDate }, endDate: { $gte: startDate } }],
      });

      for (const lwp of overlappingLWP) {
        await LeaveService.cancelLeave(
          lwp._id,
          "Auto-cancelled: Admin applied paid leave to replace LWP",
          loggedInUser._id
        );
      }
    }

    const leave = await LeaveService.applyLeave(
      { ...payload, adminOverride: true },
      employee._id,
      loggedInUser._id
    );

    // Auto-approve if requested
    if (payload.autoApprove) {
      await LeaveService.approveLeave(
        leave._id,
        loggedInUser._id,
        "Auto-approved by admin"
      );
    }

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Leave applied on behalf of employee successfully",
      data: leave,
    });
  });
}
