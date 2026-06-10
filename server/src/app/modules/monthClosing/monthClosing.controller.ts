import { catchAsync }             from "../../utils/catchAsync";
import sendResponse               from "../../utils/sendResponse";
import AppError                   from "../../errors/AppError";
import { HttpStatusCode }         from "axios";
import httpStatus                 from "http-status";
import { MonthClosingService }    from "./monthClosing.service";
import { Types }                  from "mongoose";

export class MonthClosingController {

  /* =============================
      GET STATUS FOR A MONTH
      GET /month-closing/status?month=6&year=2025
     ============================= */
  static getStatus = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const month = Number(req.query.month);
    const year  = Number(req.query.year);

    if (!month || !year) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Bad Request",
        "month and year are required"
      );
    }

    const companyId =
      loggedInUser.role === "SUPER_ADMIN"
        ? req.query.company
        : loggedInUser.company;

    if (!companyId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Bad Request",
        "Company is required"
      );
    }

    const status = await MonthClosingService.getStatus(
      new Types.ObjectId(companyId as string),
      month,
      year
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Month status fetched",
      data: status,
    });
  });

  /* =============================
          CLOSE A MONTH
      POST /month-closing/close
      Body: { month, year, closingNote? }
     ============================= */
  static closeMonth = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const { month, year, closingNote } = req.body;

    if (!month || !year) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Bad Request",
        "month and year are required"
      );
    }

    const companyId = loggedInUser.company;
    if (!companyId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Bad Request",
        "Company not found in session"
      );
    }

    // Guard: cannot close a future month
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear  = now.getFullYear();

    if (year > currentYear || (year === currentYear && month > currentMonth)) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Bad Request",
        "Cannot close a future month"
      );
    }

    const record = await MonthClosingService.closeMonth(
      new Types.ObjectId(companyId),
      Number(month),
      Number(year),
      new Types.ObjectId(loggedInUser._id),
      closingNote
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: `Payroll for month ${month}/${year} has been closed successfully`,
      data: record,
    });
  });

  /* =============================
        REOPEN A MONTH
        (SUPER_ADMIN only)
      POST /month-closing/reopen
      Body: { month, year, reopenNote? }
     ============================= */
  static reopenMonth = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;
    const { month, year, reopenNote } = req.body;

    if (!month || !year) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Bad Request",
        "month and year are required"
      );
    }

    const companyId =
      loggedInUser.role === "SUPER_ADMIN"
        ? req.body.company || loggedInUser.company
        : loggedInUser.company;

    if (!companyId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Bad Request",
        "Company not found"
      );
    }

    const record = await MonthClosingService.reopenMonth(
      new Types.ObjectId(companyId),
      Number(month),
      Number(year),
      new Types.ObjectId(loggedInUser._id),
      reopenNote
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: `Month ${month}/${year} has been reopened`,
      data: record,
    });
  });

  /* =============================
       GET ALL RECORDS (Audit Log)
      GET /month-closing
     ============================= */
  static getAllRecords = catchAsync(async (req, res) => {
    const loggedInUser = res.locals.user;

    const companyId =
      loggedInUser.role === "SUPER_ADMIN"
        ? req.query.company || loggedInUser.company
        : loggedInUser.company;

    if (!companyId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Bad Request",
        "Company is required"
      );
    }

    const records = await MonthClosingService.getAllForCompany(
      new Types.ObjectId(companyId as string)
    );

    sendResponse(res, {
      statusCode: httpStatus.OK,
      success: true,
      message: "Month closing records fetched",
      data: records,
    });
  });
}
