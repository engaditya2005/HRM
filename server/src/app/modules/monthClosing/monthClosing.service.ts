import MonthClosing from "./monthClosing.model";
import { Types } from "mongoose";
import AppError from "../../errors/AppError";
import { HttpStatusCode } from "axios";

export class MonthClosingService {
  /* =============================
       GET STATUS FOR A MONTH
     ============================= */
  static async getStatus(
    companyId: Types.ObjectId,
    month: number,
    year: number
  ) {
    const record = await MonthClosing.findOne({
      company: companyId,
      month,
      year,
    })
      .populate("closedBy", "name email")
      .populate("reopenedBy", "name email")
      .lean();

    // If no record exists → month is open
    return record ?? { isClosed: false, month, year };
  }

  /* =============================
      CHECK IF MONTH IS LOCKED
      (Used as guard in attendance / payroll)
     ============================= */
  static async isLocked(
    companyId: Types.ObjectId,
    month: number,
    year: number
  ): Promise<boolean> {
    const record = await MonthClosing.findOne({
      company: companyId,
      month,
      year,
      isClosed: true,
    }).lean();

    return !!record;
  }

  /* =============================
      CHECK IF DATE RANGE OVERLAPS WITH LOCKED MONTHS
     ============================= */
  static async isDateRangeLocked(
    companyId: Types.ObjectId,
    startDate: Date,
    endDate: Date
  ): Promise<boolean> {
    const start = new Date(startDate);
    const end = new Date(endDate);

    const monthYears: { month: number; year: number }[] = [];
    const current = new Date(start.getFullYear(), start.getMonth(), 1);

    while (current <= end) {
      monthYears.push({
        month: current.getMonth() + 1,
        year: current.getFullYear(),
      });
      current.setMonth(current.getMonth() + 1);
    }

    for (const my of monthYears) {
      const locked = await MonthClosingService.isLocked(companyId, my.month, my.year);
      if (locked) return true;
    }

    return false;
  }

  /* =============================
          CLOSE A MONTH
     ============================= */
  static async closeMonth(
    companyId: Types.ObjectId,
    month: number,
    year: number,
    closedBy: Types.ObjectId,
    closingNote?: string
  ) {
    // Upsert: create if not exists, update if exists
    const record = await MonthClosing.findOneAndUpdate(
      { company: companyId, month, year },
      {
        $set: {
          isClosed: true,
          closedBy,
          closedAt: new Date(),
          closingNote: closingNote || "",
          // Clear any previous reopen data on re-close
          reopenedBy: undefined,
          reopenedAt: undefined,
          reopenNote: undefined,
        },
      },
      { upsert: true, new: true }
    )
      .populate("closedBy", "name email")
      .lean();

    return record;
  }

  /* =============================
        REOPEN A CLOSED MONTH
        (Super Admin only)
     ============================= */
  static async reopenMonth(
    companyId: Types.ObjectId,
    month: number,
    year: number,
    reopenedBy: Types.ObjectId,
    reopenNote?: string
  ) {
    const record = await MonthClosing.findOne({
      company: companyId,
      month,
      year,
    });

    if (!record) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Not Found",
        "No closing record found for this month"
      );
    }

    if (!record.isClosed) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Bad Request",
        "This month is already open"
      );
    }

    record.isClosed    = false;
    record.reopenedBy  = reopenedBy;
    record.reopenedAt  = new Date();
    record.reopenNote  = reopenNote || "";
    await record.save();

    return record;
  }

  /* =============================
      GET ALL CLOSING RECORDS
      (For audit list page)
     ============================= */
  static async getAllForCompany(companyId: Types.ObjectId) {
    return MonthClosing.find({ company: companyId })
      .populate("closedBy",   "name email")
      .populate("reopenedBy", "name email")
      .sort({ year: -1, month: -1 })
      .lean();
  }
}
