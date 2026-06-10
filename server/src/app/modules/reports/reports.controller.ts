import { Request, Response } from "express";
import { reportsService } from "./reports.service";
import { catchAsync } from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import httpStatus from "http-status";

export class ReportsController {
  getAttendanceReport = catchAsync(async (req: Request, res: Response): Promise<any> => {
    const { startDate, endDate, company } = req.query;
    const loggedInUser = res.locals.user;
    const tenantId = loggedInUser?.role === "SUPER_ADMIN" ? company : loggedInUser?.company;

    if (!tenantId && loggedInUser?.role !== "SUPER_ADMIN") {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    if (!startDate || !endDate) {
      return res.status(400).json({ success: false, message: "Start date and end date are required" });
    }

    const data = await reportsService.getAttendanceReport(
      tenantId as string,
      new Date(startDate as string),
      new Date(endDate as string)
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Attendance report fetched successfully",
      data,
    });
  });

  getPunchStateReport = catchAsync(async (req: Request, res: Response): Promise<any> => {
    const { startDate, endDate, branch, company } = req.query;
    const loggedInUser = res.locals.user;

    const filter: Record<string, any> = {};

    if (loggedInUser.role !== "SUPER_ADMIN") {
      filter.company = loggedInUser.company;
    } else if (company) {
      filter.company = company;
    }

    if (
      loggedInUser.role === "JUNIOR_ADMIN" ||
      loggedInUser.role === "BRANCH_ADMIN" ||
      (loggedInUser.role === "HR" && loggedInUser.branch)
    ) {
      filter.branch = loggedInUser.branch;
    } else if (loggedInUser.role === "ADMIN" || loggedInUser.role === "HR") {
      if (branch) {
        filter.branch = branch;
      } else {
        filter.branch = { $in: [null, undefined] };
      }
    } else if (branch) {
      filter.branch = branch;
    }

    if (!startDate || !endDate) {
      return res.status(400).json({ success: false, message: "Start date and end date are required" });
    }

    const data = await reportsService.getPunchStateReport(
      filter,
      startDate as string,
      endDate as string
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Punch state report fetched successfully",
      data,
    });
  });

  getMusterRollReport = catchAsync(async (req: Request, res: Response): Promise<any> => {
    const { month, year, branch, company } = req.query;
    const loggedInUser = res.locals.user;
    const tenantId = loggedInUser?.role === "SUPER_ADMIN" ? company : loggedInUser?.company;

    if (!tenantId && loggedInUser?.role !== "SUPER_ADMIN") {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }

    if (!month || !year) {
      return res.status(400).json({ success: false, message: "Month and year are required" });
    }

    let branchId = branch;
    if (
      loggedInUser.role === "JUNIOR_ADMIN" ||
      loggedInUser.role === "BRANCH_ADMIN" ||
      (loggedInUser.role === "HR" && loggedInUser.branch)
    ) {
      branchId = loggedInUser.branch;
    }

    const data = await reportsService.getMusterRollReport(
      tenantId as string,
      branchId as string,
      Number(month),
      Number(year)
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Muster roll report fetched successfully",
      data,
    });
  });
}

export const reportsController = new ReportsController();
