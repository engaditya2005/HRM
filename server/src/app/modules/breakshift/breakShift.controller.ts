import { Request, Response, NextFunction } from "express";
import { catchAsync } from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import httpStatus from "http-status";
import AppError from "../../errors/AppError";
import { HttpStatusCode } from "axios";
import Employee from "../employee/employee.model";
import AttendancePunch from "./attendancePunch.model";
import { BreakShiftService } from "./breakShift.service";
import mongoose, { Types } from "mongoose";

export class BreakShiftController {

  /* =============================
      EMPLOYEE: PUNCH IN / OUT
     ============================= */
  static punch = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const loggedInUser = res.locals.user as any;

    // Only EMPLOYEE role can self-punch
    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Employee profile not found!"
      );
    }

    const { location, method } = req.body;

    const result = await BreakShiftService.punch(
      employee._id,
      loggedInUser._id,
      { location, method }
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: result.message,
      data: result,
    });
  });

  /* =============================
      EMPLOYEE: GET TODAY'S PUNCHES
     ============================= */
  static getTodayPunches = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const loggedInUser = res.locals.user as any;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Employee profile not found!"
      );
    }

    const summary = await BreakShiftService.getTodayPunches(employee._id);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Today's punch summary fetched",
      data: summary,
    });
  });

  /* =============================
      EMPLOYEE: GET PUNCHES BY DATE
     ============================= */
  static getPunchesByDate = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const loggedInUser = res.locals.user as any;
    const { date } = req.query;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Employee profile not found!"
      );
    }

    const targetDate = date ? new Date(date as string) : new Date();
    const summary = await BreakShiftService.getPunchesByDate(
      employee._id,
      targetDate
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Punch summary fetched",
      data: summary,
    });
  });

  /* =============================
      ADMIN: GET PUNCH HISTORY
     ============================= */
  static getPunchHistory = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const loggedInUser = res.locals.user as any;
    const { employeeId, startDate, endDate, page, limit } = req.query;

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

    if (employeeId) filter.employee = new Types.ObjectId(employeeId as string);

    if (startDate || endDate) {
      filter.date = {};
      if (startDate) {
        const s = new Date(startDate as string);
        s.setHours(0, 0, 0, 0);
        filter.date.$gte = s;
      }
      if (endDate) {
        const e = new Date(endDate as string);
        e.setHours(23, 59, 59, 999);
        filter.date.$lte = e;
      }
    }

    const result = await BreakShiftService.getPunchHistory(filter, {
      page: Number(page) || 1,
      limit: Number(limit) || 50,
    });

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Punch history fetched",
      data: result,
    });
  });

  /* =============================
      ADMIN: MANUAL PUNCH (ADD)
     ============================= */
  static adminAddPunch = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const loggedInUser = res.locals.user as any;
    const { employeeId, date, timestamp, type, reason, location } = req.body;

    // Company isolation check
    if (loggedInUser.role !== "SUPER_ADMIN") {
      const emp = await Employee.findById(employeeId).lean();
      if (
        !emp ||
        emp.company.toString() !== loggedInUser.company?.toString()
      ) {
        throw new AppError(
          HttpStatusCode.Forbidden,
          "Forbidden",
          "Access denied"
        );
      }

      // Branch admin → only their branch
      if (
        (loggedInUser.role === "JUNIOR_ADMIN" ||
          loggedInUser.role === "BRANCH_ADMIN") &&
        emp.branch?.toString() !== loggedInUser.branch?.toString()
      ) {
        throw new AppError(
          HttpStatusCode.Forbidden,
          "Forbidden",
          "You can only manage punches for your branch"
        );
      }
    }

    const punch = await BreakShiftService.adminAddPunch(
      new Types.ObjectId(employeeId),
      new Date(date),
      new Date(timestamp),
      type,
      loggedInUser._id,
      reason || "Admin manual entry",
      location
    );

    sendResponse(res, {
      statusCode: httpStatus.CREATED,
      success: true,
      message: "Punch added manually",
      data: punch,
    });
  });

  /* =============================
      ADMIN: CORRECT A PUNCH TIMESTAMP
     ============================= */
  static adminCorrectPunch = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { id } = req.params;
    const { timestamp, reason } = req.body;
    const loggedInUser = res.locals.user as any;

    // Verify punch belongs to admin's company
    const punch = await AttendancePunch.findById(id).lean();
    if (!punch) {
      throw new AppError(HttpStatusCode.NotFound, "Not Found", "Punch not found");
    }

    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      punch.company.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }

    const updated = await BreakShiftService.adminCorrectPunch(
      id as string,
      new Date(timestamp),
      reason || "Admin correction",
      loggedInUser._id
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Punch corrected successfully",
      data: updated,
    });
  });

  /* =============================
      ADMIN: DELETE A PUNCH
     ============================= */
  static adminDeletePunch = catchAsync(async (req: Request, res: Response, next: NextFunction) => {
    const { id } = req.params;
    const loggedInUser = res.locals.user as any;

    const punch = await AttendancePunch.findById(id).lean();
    if (!punch) {
      throw new AppError(HttpStatusCode.NotFound, "Not Found", "Punch not found");
    }

    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      punch.company.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }

    const result = await BreakShiftService.adminDeletePunch(id as string, loggedInUser._id);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: result.message,
      data: null,
    });
  });
}
