import { catchAsync } from "../../utils/catchAsync";
import { AttendanceService } from "./attendance.service";
import sendResponse from "../../utils/sendResponse";
import httpStatus from "http-status";
import AppError from "../../errors/AppError";
import { HttpStatusCode } from "axios";
import Employee from "../employee/employee.model";
import Attendance from "./attendance.model";
import { MonthClosingService } from "../monthClosing/monthClosing.service";
import { getDefaultTimeZone } from "../../utils/timezone";
import { Types } from "mongoose";

const getTimeZoneOffsetMinutes = (date: Date, timeZone: string) => {
  const utc = new Date(date.toLocaleString("en-US", { timeZone: "UTC" }));
  const tz = new Date(date.toLocaleString("en-US", { timeZone }));
  return (utc.getTime() - tz.getTime()) / 60000;
};

const zonedDateTimeToUtc = (
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  ms: number,
  timeZone: string
) => {
  const dateUtc = new Date(Date.UTC(year, month - 1, day, hour, minute, second, ms));
  const offsetMinutes = getTimeZoneOffsetMinutes(dateUtc, timeZone);
  return new Date(dateUtc.getTime() + offsetMinutes * 60000);
};

export class AttendanceController {
  static manualCheckIn = catchAsync(async (req, res) => {
    const { employee: employeeId, checkInLocation } = req.body;
    const loggedInUser = res.locals.user;

    const employee = await Employee.findById(employeeId);
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
    }

    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      employee.company?.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }

    if (
      (loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
      employee.branch?.toString() !== loggedInUser.branch?.toString()
    ) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "You can only mark attendance for your branch");
    }

    const attendance = await AttendanceService.checkIn(
      { checkInMethod: "Manual", checkInLocation },
      employee._id,
      loggedInUser._id
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Manual check-in successful",
      data: attendance,
    });
  });

  static manualCheckOut = catchAsync(async (req, res) => {
    const { employee: employeeId, checkOutLocation } = req.body;
    const loggedInUser = res.locals.user;

    const employee = await Employee.findById(employeeId);
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
    }

    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      employee.company?.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }

    if (
      (loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
      employee.branch?.toString() !== loggedInUser.branch?.toString()
    ) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "You can only mark attendance for your branch");
    }

    const attendance = await AttendanceService.checkOut(
      { checkOutMethod: "Manual", checkOutLocation },
      employee._id
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Manual check-out successful",
      data: attendance,
    });
  });
  static checkIn = catchAsync(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }

    const attendance = await AttendanceService.checkIn(payload, employee._id, loggedInUser._id);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Checked in successfully",
      data: attendance,
    });
  });

  static checkOut = catchAsync(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }

    const attendance = await AttendanceService.checkOut(payload, employee._id);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Checked out successfully",
      data: attendance,
    });
  });

  static breakIn = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }

    const result = await AttendanceService.breakIn(employee._id);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Break started",
      data: result,
    });
  });

  static breakOut = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }

    const result = await AttendanceService.breakOut(employee._id);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: result.message,
      data: result,
    });
  });

  static autoMarkMCO = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }

    const result = await AttendanceService.autoMarkMCO(employee._id);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: result ? "Attendance marked as MCO" : "No MCO condition met",
      data: result,
    });
  });


  static getTodayAttendance = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }

    const attendance = await AttendanceService.getTodayAttendance(employee._id);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Today's attendance fetched successfully",
      data: attendance,
    });
  });

  static getAttendanceByDateRange = catchAsync(async (req, res) => {
    const { startDate, endDate, page, limit, employee, branch, status, department } = req.query;
    const loggedInUser = res.locals.user;

    const filter: Record<string, any> = {};

    if (loggedInUser.role !== "SUPER_ADMIN") {
      filter.company = loggedInUser.company;
    }

    if (employee) filter.employee = employee;

    if (
      loggedInUser.role === "JUNIOR_ADMIN" ||
      loggedInUser.role === "BRANCH_ADMIN" ||
      (loggedInUser.role === "HR" && loggedInUser.branch)
    ) {
      filter.branch = loggedInUser.branch;
      if (employee) filter.employee = employee;
    } else if (loggedInUser.role === "ADMIN") {
      // If branch is provided, filter by it. If not, only show company-level (no branch)
      if (branch) {
        filter.branch = branch;
      } else {
        filter.branch = { $in: [null, undefined] };
      }
      if (employee) filter.employee = employee;
    } else {
      if (branch) filter.branch = branch;
      if (employee) filter.employee = employee;
    }

    // Role-based department restriction for sub-accounts
    if (!loggedInUser.allDepartmentsAccess && loggedInUser.accessibleDepartments?.length > 0) {
      const deptEmployees = await Employee.find({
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
        } else {
          filter.employee = employee;
        }
      } else {
        filter.employee = { $in: empIds };
      }
    }

    if (status) filter.status = status;
    if (department) filter.department = department;

    const parseDate = (dateStr: string) => {
      const parts = dateStr.split("-");
      if (parts.length === 3) {
        // Handle YYYY-MM-DD
        if (parts[0].length === 4) return { y: Number(parts[0]), m: Number(parts[1]), d: Number(parts[2]) };
        // Handle DD-MM-YYYY
        if (parts[2].length === 4) return { y: Number(parts[2]), m: Number(parts[1]), d: Number(parts[0]) };
      }
      return { y: 0, m: 0, d: 0 };
    };

    const sDate = parseDate(String(startDate));
    const eDate = parseDate(String(endDate));

    const timeZone = getDefaultTimeZone();
    const start = zonedDateTimeToUtc(sDate.y, sDate.m, sDate.d, 0, 0, 0, 0, timeZone);
    const end = zonedDateTimeToUtc(eDate.y, eDate.m, eDate.d, 23, 59, 59, 999, timeZone);

    // Ensure branch and company are properly typed as ObjectIds
    if (filter.branch && typeof filter.branch === 'string') {
        filter.branch = new Employee.db.base.Types.ObjectId(filter.branch);
    }
    if (filter.company && typeof filter.company === 'string') {
        filter.company = new Employee.db.base.Types.ObjectId(filter.company);
    }
    if (filter.employee && typeof filter.employee === 'string') {
        filter.employee = new Employee.db.base.Types.ObjectId(filter.employee);
    }
    if (filter.department && typeof filter.department === 'string') {
        filter.department = new Employee.db.base.Types.ObjectId(filter.department);
    }

    console.log("[Attendance DEBUG] Final Filter:", JSON.stringify(filter, null, 2));
    console.log("[Attendance DEBUG] UTC Range:", start.toISOString(), "to", end.toISOString());

    const result = await AttendanceService.getAttendanceByDateRange(filter, start, end, {
      page: Number(page) || 1,
      limit: Number(limit) || 31,
    });

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Attendance fetched successfully",
      data: result,
    });
  });

  static triggerAttendanceCheck = catchAsync(async (req, res) => {
    const { daysAgo } = req.query;
    const { runAttendanceCheck } = require("../../jobs/attendance.cron");
    
    const result = await runAttendanceCheck(Number(daysAgo) || 1);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: `Attendance check completed. ${result.markedCount} absent records created.`,
      data: result,
    });
  });

  static getMyAttendance = catchAsync(async (req, res) => {
    const { month, year } = req.query;
    const loggedInUser = res.locals.user;

    const employee = await Employee.findOne({ user: loggedInUser._id });
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }

    const currentDate = new Date();
    const monthNum = month ? Number(month) : currentDate.getMonth() + 1;
    const yearNum = year ? Number(year) : currentDate.getFullYear();

    const result = await AttendanceService.getEmployeeAttendance(employee._id, monthNum, yearNum);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "My attendance fetched successfully",
      data: result,
    });
  });

  static getEmployeeAttendance = catchAsync(async (req, res) => {
    const { id } = req.params;
    const { month, year } = req.query;
    const loggedInUser = res.locals.user;

    const employee = await Employee.findById(id);
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
    }

    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      employee.company?.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }

    if (
      (loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
      employee.branch?.toString() !== loggedInUser.branch?.toString()
    ) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "You can only view your branch attendance");
    }

    const currentDate = new Date();
    const monthNum = month ? Number(month) : currentDate.getMonth() + 1;
    const yearNum = year ? Number(year) : currentDate.getFullYear();

    const result = await AttendanceService.getEmployeeAttendance(employee._id, monthNum, yearNum);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Employee attendance fetched successfully",
      data: result,
    });
  });

  static markAttendance = catchAsync(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;

    const employee = await Employee.findById(payload.employee);
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
    }

    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      employee.company?.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }

    if (
      (loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
      employee.branch?.toString() !== loggedInUser.branch?.toString()
    ) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "You can only mark attendance for your branch");
    }

    // Month closing check
    const targetDate = new Date(payload.date);
    const month = targetDate.getMonth() + 1;
    const year = targetDate.getFullYear();
    const companyId = employee.company;

    if (companyId) {
      const isLocked = await MonthClosingService.isLocked(
        new Types.ObjectId(companyId.toString()),
        month,
        year
      );
      if (isLocked) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          `Cannot mark/modify attendance because the month of ${month}/${year} is closed/locked.`
        );
      }
    }

    payload.company = employee.company;
    payload.branch = employee.branch;

    const attendance = await AttendanceService.markAttendance(payload, loggedInUser._id);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Attendance marked successfully",
      data: attendance,
    });
  });

  static regularizeAttendance = catchAsync(async (req, res) => {
    const { id } = req.params;
    const payload = req.body;
    const loggedInUser = res.locals.user;

    const attendanceId = Array.isArray(id) ? id[0] : id;
    if (!attendanceId) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Attendance id is required");
    }

    const existingAttendance = await Attendance.findById(attendanceId);
    if (!existingAttendance) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Attendance record not found");
    }

    // Month closing check
    const targetDate = new Date(existingAttendance.date);
    const month = targetDate.getMonth() + 1;
    const year = targetDate.getFullYear();
    const companyId = existingAttendance.company;

    if (companyId) {
      const isLocked = await MonthClosingService.isLocked(
        new Types.ObjectId(companyId.toString()),
        month,
        year
      );
      if (isLocked) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          `Cannot regularize attendance because the month of ${month}/${year} is closed/locked.`
        );
      }
    }

    const attendance = await AttendanceService.regularizeAttendance(
      new Types.ObjectId(attendanceId),
      payload,
      loggedInUser._id
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Attendance regularized successfully",
      data: attendance,
    });
  });

  static getAttendanceStats = catchAsync(async (req, res) => {
    const { date } = req.query;
    const loggedInUser = res.locals.user;

    const companyId = loggedInUser.role === "SUPER_ADMIN" ? req.query.company : loggedInUser.company;

    if (!companyId) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Company is required");
    }

    const targetDate = date ? new Date(date as string) : new Date();

    const stats = await AttendanceService.getAttendanceStats(new Types.ObjectId(String(companyId)), targetDate);

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Attendance stats fetched successfully",
      data: stats,
    });
  });

  static bulkMarkAttendance = catchAsync(async (req, res) => {
    const { employeeIds, fromDate, toDate, status, notes } = req.body;
    const loggedInUser = res.locals.user;

    const companyId = loggedInUser.role === "SUPER_ADMIN"
      ? req.body.company
      : loggedInUser.company;

    if (!companyId) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Company is required.");
    }

    const result = await AttendanceService.bulkMarkAttendance({
      employeeIds,
      fromDate,
      toDate,
      status,
      notes,
      companyId: new Types.ObjectId(companyId.toString()),
      markedBy: loggedInUser._id,
    });

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: `Bulk attendance marked. ${result.markedCount} records created/updated, ${result.skippedCount} skipped (already have punch-in).`,
      data: result,
    });
  });

  static getOvertimeRequests = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const companyId = loggedInUser.role === "SUPER_ADMIN" ? req.query.company : loggedInUser.company;

    if (!companyId) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Company is required");
    }

    const result = await AttendanceService.getOvertimeRequests(
      new Types.ObjectId(String(companyId)),
      req.query as any
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Overtime requests fetched successfully",
      data: result,
    });
  });

  static updateOvertimeStatus = catchAsync(async (req, res) => {
    const { id } = req.params;
    const { status, approvedHours, notes } = req.body;
    const loggedInUser = res.locals.user;

    const attendance = await Attendance.findById(id);
    if (!attendance) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Attendance record not found");
    }

    if (
      loggedInUser.role !== "SUPER_ADMIN" &&
      attendance.company?.toString() !== loggedInUser.company?.toString()
    ) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }

    const result = await AttendanceService.updateOvertimeStatus(
      new Types.ObjectId(id as string),
      {
        status,
        approvedHours,
        notes,
        managerId: loggedInUser._id,
      }
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: `Overtime request ${status.toLowerCase()} successfully`,
      data: result,
    });
  });
}
