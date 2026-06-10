import { Types } from "mongoose";
import AttendancePunch from "./attendancePunch.model";
import Attendance from "../attendence/attendance.model";
import Employee from "../employee/employee.model";
import AppError from "../../errors/AppError";
import { HttpStatusCode } from "axios";
import Roster from "../roster/roster.model";
import Shift from "../shift/shift.model";
import Leave from "../leave/leave.model";

/* ============================= */
/*         HELPER TYPES          */
/* ============================= */

export interface PunchPair {
  slotIndex: number;
  in: Date;
  out: Date | null;
  durationMinutes: number;
}

export interface PunchSummary {
  punches: {
    _id: string;
    type: "IN" | "OUT";
    timestamp: Date;
    punchIndex: number;
    method: string;
    location?: { latitude: number; longitude: number; address?: string };
    isManual: boolean;
  }[];
  pairs: PunchPair[];
  totalWorkedMinutes: number;
  totalWorkedHours: number;
  breakMinutes: number;
  hasMissedPunch: boolean; // odd number of punches = missed
  status: "Present" | "Half-Day" | "Absent" | "In-Progress";
  allowMultiPunch: boolean;
}

/* ============================= */
/*         HELPER: Pair Punches  */
/* ============================= */

function buildPairs(
  sortedPunches: { type: "IN" | "OUT"; timestamp: Date }[]
): PunchPair[] {
  const pairs: PunchPair[] = [];
  let slotIndex = 0;

  for (let i = 0; i < sortedPunches.length; i += 2) {
    const inPunch = sortedPunches[i];
    const outPunch = sortedPunches[i + 1] || null;

    if (inPunch.type !== "IN") continue; // safety check

    const durationMinutes = outPunch
      ? Math.floor(
          (outPunch.timestamp.getTime() - inPunch.timestamp.getTime()) / 60000
        )
      : 0;

    pairs.push({
      slotIndex,
      in: inPunch.timestamp,
      out: outPunch ? outPunch.timestamp : null,
      durationMinutes,
    });
    slotIndex++;
  }

  return pairs;
}

function calculateBreakMinutes(pairs: PunchPair[]): number {
  let breakMinutes = 0;
  for (let i = 0; i < pairs.length - 1; i++) {
    const currentOut = pairs[i].out;
    const nextIn = pairs[i + 1].in;
    if (currentOut) {
      breakMinutes += Math.floor(
        (nextIn.getTime() - currentOut.getTime()) / 60000
      );
    }
  }
  return breakMinutes;
}

/* ============================= */
/*           SERVICE             */
/* ============================= */

export class BreakShiftService {
  /* =============================
          PUNCH (IN or OUT)
     ============================= */
  static async punch(
    employeeId: Types.ObjectId,
    createdBy: Types.ObjectId,
    payload: {
      location?: { latitude: number; longitude: number; address?: string };
      method?: "Web" | "Mobile" | "Biometric" | "Manual";
    }
  ) {
    const employee = await Employee.findById(employeeId).lean();
    if (!employee) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Employee not found!"
      );
    }

    // Start of today (server local date)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Get all today's punches sorted by timestamp
    const existingPunches = await AttendancePunch.find({
      employee: employeeId,
      date: today,
    })
      .sort({ punchIndex: 1 })
      .lean();

    // Max 8 punches per day (4 IN + 4 OUT = ultra-flexible)
    const MAX_PUNCHES = 8;
    if (existingPunches.length >= MAX_PUNCHES) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        `Maximum ${MAX_PUNCHES} punches per day reached. Please contact your admin.`
      );
    }

    const punchIndex = existingPunches.length;

    // Auto-detect type: even index = IN, odd index = OUT
    const type: "IN" | "OUT" = punchIndex % 2 === 0 ? "IN" : "OUT";

    const now = new Date();

    // Create the punch record
    const punch = await AttendancePunch.create({
      employee: employeeId,
      company: employee.company,
      branch: employee.branch,
      date: today,
      timestamp: now,
      type,
      punchIndex,
      location: payload.location,
      method: payload.method || "Web",
      isManual: false,
      createdBy,
    });

    // After every OUT punch → recalculate and sync to Attendance
    if (type === "OUT") {
      await BreakShiftService._syncToAttendance(
        employeeId,
        employee.company,
        employee.branch,
        today,
        createdBy
      );
    }

    // If this is the very first punch (first IN) → create Attendance skeleton
    if (punchIndex === 0) {
      await BreakShiftService._ensureAttendanceRecord(
        employeeId,
        employee.company,
        employee.branch,
        today,
        now,
        createdBy
      );
    }

    return {
      punch,
      type,
      punchIndex,
      message:
        type === "IN"
          ? `Punched IN successfully at ${now.toLocaleTimeString()}`
          : `Punched OUT successfully at ${now.toLocaleTimeString()}`,
    };
  }

  /* =============================
      CREATE ATTENDANCE SKELETON
     ============================= */
  private static async _ensureAttendanceRecord(
    employeeId: Types.ObjectId,
    company: Types.ObjectId,
    branch: Types.ObjectId | undefined,
    date: Date,
    checkInTime: Date,
    createdBy: Types.ObjectId
  ) {
    const existing = await Attendance.findOne({ employee: employeeId, date });
    if (!existing) {
      await Attendance.create({
        employee: employeeId,
        company,
        branch,
        date,
        checkIn: checkInTime,
        checkInMethod: "Web",
        status: "Present",
        isLate: false,
        lateMinutes: 0,
        isEarlyLeave: false,
        earlyLeaveMinutes: 0,
        totalHours: 0,
        overtimeHours: 0,
        isRegularized: false,
        createdBy,
      });
    }
  }

  /* =============================
      SYNC PUNCH DATA → ATTENDANCE
     ============================= */
  private static async _syncToAttendance(
    employeeId: Types.ObjectId,
    company: Types.ObjectId,
    branch: Types.ObjectId | undefined,
    date: Date,
    updatedBy: Types.ObjectId
  ) {
    const allPunches = await AttendancePunch.find({
      employee: employeeId,
      date,
    })
      .sort({ punchIndex: 1 })
      .lean();

    if (!allPunches.length) return;

    const pairs = buildPairs(allPunches);
    const totalWorkedMinutes = pairs.reduce(
      (sum, p) => sum + p.durationMinutes,
      0
    );
    const totalHours = parseFloat((totalWorkedMinutes / 60).toFixed(2));
    const breakMinutes = calculateBreakMinutes(pairs);

    // Check if employee has an approved half-day leave today
    const utcToday = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const hasHalfDayLeave = await Leave.findOne({
      employee: employeeId,
      status: "Approved",
      isHalfDay: true,
      startDate: { $lte: utcToday },
      endDate: { $gte: utcToday },
    }).select("_id").lean();

    // Final status based on total worked time
    let status: "Present" | "Half-Day" | "On-Leave" = "Present";
    if (hasHalfDayLeave) status = "On-Leave";
    else if (totalHours < 4) status = "Half-Day";

    const firstIn = allPunches[0].timestamp;
    const lastOut = allPunches[allPunches.length - 1].timestamp;

    const existingAttendance = await Attendance.findOne({ employee: employeeId, date });

    // Store break info in notes for reference, but preserve leave code if on leave
    const notesValue = hasHalfDayLeave && existingAttendance?.notes
      ? existingAttendance.notes
      : `Split shift — ${pairs.length} slot(s), break: ${breakMinutes} min`;

    // Update existing Attendance record
    await Attendance.findOneAndUpdate(
      { employee: employeeId, date },
      {
        checkIn: firstIn,
        checkOut: lastOut,
        totalHours,
        breakDuration: breakMinutes,
        status,
        isEarlyLeave: false,
        notes: notesValue,
      },
      { upsert: true, new: true }
    );
  }

  /* =============================
        GET TODAY'S PUNCHES
     ============================= */
  static async getTodayPunches(employeeId: Types.ObjectId): Promise<PunchSummary> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const punches = await AttendancePunch.find({
      employee: employeeId,
      date: today,
    })
      .sort({ punchIndex: 1 })
      .lean();

    // Check roster for today's shift
    const roster = await Roster.findOne({ employee: employeeId, rosterDate: today }).populate("shift").lean();
    const allowMultiPunch = (roster?.shift as any)?.allowMultiPunch || false;

    return BreakShiftService._buildSummary(punches, allowMultiPunch);
  }

  /* =============================
       GET PUNCHES BY DATE
     ============================= */
  static async getPunchesByDate(
    employeeId: Types.ObjectId,
    date: Date
  ): Promise<PunchSummary> {
    const dateOnly = new Date(date);
    dateOnly.setHours(0, 0, 0, 0);

    const punches = await AttendancePunch.find({
      employee: employeeId,
      date: dateOnly,
    })
      .sort({ punchIndex: 1 })
      .lean();

    const roster = await Roster.findOne({ employee: employeeId, rosterDate: dateOnly }).populate("shift").lean();
    const allowMultiPunch = (roster?.shift as any)?.allowMultiPunch || false;

    return BreakShiftService._buildSummary(punches, allowMultiPunch);
  }

  /* =============================
        ADMIN: GET PUNCH HISTORY
     ============================= */
  static async getPunchHistory(
    filter: Record<string, any>,
    query: { page?: number; limit?: number } = {}
  ) {
    const page = query.page || 1;
    const limit = query.limit || 50;
    const skip = (page - 1) * limit;

    const punches = await AttendancePunch.find(filter)
      .sort({ date: -1, punchIndex: 1 })
      .skip(skip)
      .limit(limit)
      .populate("employee", "employeeId firstName lastName email")
      .populate("company", "name code")
      .populate("branch", "name code")
      .lean();

    const total = await AttendancePunch.countDocuments(filter);

    return {
      punches,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  /* =============================
      ADMIN: MANUAL ADD PUNCH
     ============================= */
  static async adminAddPunch(
    employeeId: Types.ObjectId,
    date: Date,
    timestamp: Date,
    type: "IN" | "OUT",
    createdBy: Types.ObjectId,
    reason: string,
    location?: { latitude: number; longitude: number }
  ) {
    const employee = await Employee.findById(employeeId).lean();
    if (!employee) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Employee not found!"
      );
    }

    const dateOnly = new Date(date);
    dateOnly.setHours(0, 0, 0, 0);

    // Get current punches and determine index
    const existingPunches = await AttendancePunch.find({
      employee: employeeId,
      date: dateOnly,
    })
      .sort({ punchIndex: 1 })
      .lean();

    // Validate: type must alternate (IN → OUT → IN → OUT)
    if (existingPunches.length > 0) {
      const lastPunch = existingPunches[existingPunches.length - 1];
      if (lastPunch.type === type) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          `Last punch was also ${type}. Next punch must be ${type === "IN" ? "OUT" : "IN"}.`
        );
      }
    }

    const punchIndex = existingPunches.length;

    const punch = await AttendancePunch.create({
      employee: employeeId,
      company: employee.company,
      branch: employee.branch,
      date: dateOnly,
      timestamp,
      type,
      punchIndex,
      location,
      method: "Manual",
      isManual: true,
      manualReason: reason,
      createdBy,
    });

    // Re-sync attendance after manual punch
    await BreakShiftService._syncToAttendance(
      employeeId,
      employee.company,
      employee.branch,
      dateOnly,
      createdBy
    );

    return punch;
  }

  /* =============================
      ADMIN: DELETE A PUNCH
     ============================= */
  static async adminDeletePunch(punchId: string, updatedBy: Types.ObjectId) {
    const punch = await AttendancePunch.findById(punchId).lean();
    if (!punch) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Punch record not found!"
      );
    }

    await AttendancePunch.findByIdAndDelete(punchId);

    // Re-index remaining punches for that employee+date
    const remaining = await AttendancePunch.find({
      employee: punch.employee,
      date: punch.date,
    }).sort({ punchIndex: 1 });

    for (let i = 0; i < remaining.length; i++) {
      remaining[i].punchIndex = i;
      await remaining[i].save();
    }

    // Re-sync attendance
    const employee = await Employee.findById(punch.employee).lean();
    if (employee) {
      await BreakShiftService._syncToAttendance(
        punch.employee as Types.ObjectId,
        punch.company as Types.ObjectId,
        punch.branch as Types.ObjectId | undefined,
        punch.date,
        updatedBy
      );
    }

    return { message: "Punch deleted and attendance recalculated" };
  }

  /* =============================
       ADMIN: CORRECT A PUNCH
     ============================= */
  static async adminCorrectPunch(
    punchId: string,
    newTimestamp: Date,
    reason: string,
    updatedBy: Types.ObjectId
  ) {
    const punch = await AttendancePunch.findById(punchId);
    if (!punch) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Punch record not found!"
      );
    }

    punch.timestamp = newTimestamp;
    punch.isManual = true;
    punch.manualReason = reason;
    await punch.save();

    // Re-sync attendance
    const employee = await Employee.findById(punch.employee).lean();
    if (employee) {
      await BreakShiftService._syncToAttendance(
        punch.employee as Types.ObjectId,
        punch.company as Types.ObjectId,
        punch.branch as Types.ObjectId | undefined,
        punch.date,
        updatedBy
      );
    }

    return punch;
  }

  /* =============================
        INTERNAL: BUILD SUMMARY
     ============================= */
  private static _buildSummary(punches: any[], allowMultiPunch: boolean): PunchSummary {
    const pairs = buildPairs(punches);
    const totalWorkedMinutes = pairs.reduce(
      (sum, p) => sum + p.durationMinutes,
      0
    );
    const totalHours = parseFloat((totalWorkedMinutes / 60).toFixed(2));
    const breakMinutes = calculateBreakMinutes(pairs);
    const hasMissedPunch = punches.length % 2 !== 0;

    let status: PunchSummary["status"] = "Absent";
    if (punches.length > 0 && punches.length % 2 !== 0) {
      status = "In-Progress"; // odd = currently clocked in
    } else if (totalHours >= 4) {
      status = "Present";
    } else if (totalHours > 0) {
      status = "Half-Day";
    }

    return {
      punches: punches.map((p) => ({
        _id: p._id.toString(),
        type: p.type,
        timestamp: p.timestamp,
        punchIndex: p.punchIndex,
        method: p.method,
        location: p.location,
        isManual: p.isManual,
      })),
      pairs,
      totalWorkedMinutes,
      totalWorkedHours: totalHours,
      breakMinutes,
      hasMissedPunch,
      status,
      allowMultiPunch,
    };
  }
}
