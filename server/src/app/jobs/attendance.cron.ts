import cron from "node-cron";
import Employee from "../modules/employee/employee.model";
import Attendance from "../modules/attendence/attendance.model";
import Roster from "../modules/roster/roster.model";
import Tenant from "../modules/tenant/tenant.model";
import Leave from "../modules/leave/leave.model";
import LeaveType from "../modules/leave/leaveType.model";
import { logger } from "../../core/utils/logger.util";

const APP_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Kolkata";

function zonedToUtc(year: number, month: number, day: number, h: number, m: number, s: number, ms: number, timeZone: string): Date {
  const dateUtc = new Date(Date.UTC(year, month - 1, day, h, m, s, ms));
  const utcStr = dateUtc.toLocaleString("en-US", { timeZone: "UTC" });
  const tzStr  = dateUtc.toLocaleString("en-US", { timeZone });
  const offsetMs = (new Date(utcStr).getTime() - new Date(tzStr).getTime());
  return new Date(dateUtc.getTime() + offsetMs);
}

function getDayRange(daysAgo = 0): { startOfDay: Date; endOfDay: Date } {
  const now = new Date();

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year  = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day   = Number(parts.find((p) => p.type === "day")?.value);

  const target = new Date(Date.UTC(year, month - 1, day - daysAgo));
  const y = target.getUTCFullYear();
  const m = target.getUTCMonth() + 1;
  const d = target.getUTCDate();

  const startOfDay = zonedToUtc(y, m, d,  0,  0,  0,   0, APP_TIMEZONE);
  const endOfDay   = zonedToUtc(y, m, d, 23, 59, 59, 999, APP_TIMEZONE);

  return { startOfDay, endOfDay };
}

export async function runAttendanceCheck(daysAgo = 1): Promise<{ markedCount: number }> {
  const { startOfDay, endOfDay } = getDayRange(daysAgo);

  logger.info(
    { startOfDay: startOfDay.toISOString(), endOfDay: endOfDay.toISOString(), daysAgo },
    "[CRON] Attendance check started"
  );

  let markedCount = 0;

  const tenants = await Tenant.find({ isActive: true, isDeleted: false })
    .select("_id name")
    .lean()
    .exec();

  for (const tenant of tenants) {
    const activeEmployees = await Employee.find({
      company: tenant._id,
      isActive: true,
      isOfferAccepted: true,
      isDeleted: false,
    })
      .select("_id company branch department")
      .lean()
      .exec();

    for (const emp of activeEmployees) {
      const existingAttendance = await Attendance.findOne({
        company: tenant._id,
        employee: emp._id,
        date: { $gte: startOfDay, $lte: endOfDay },
      })
        .select("_id")
        .lean()
        .exec();

      if (existingAttendance) continue;

      const rosterEntry = await Roster.findOne({
        company: tenant._id,
        employee: emp._id,
        rosterDate: { $gte: startOfDay, $lte: endOfDay },
        isDeleted: false,
      })
        .select("status")
        .lean()
        .exec();

      let missingStatus: "Absent" | "Week-Off" | "Holiday" | "On-Leave" = "Absent";
      if (rosterEntry) {
        if (rosterEntry.status === "Week-Off") missingStatus = "Week-Off";
        else if (rosterEntry.status === "Holiday") missingStatus = "Holiday";
        else if (rosterEntry.status === "On-Leave") missingStatus = "On-Leave";
      }

      let leaveNotes: string | undefined = undefined;
      if (missingStatus === "On-Leave") {
        // Look up the active leave record to get the leave type code
        const leaveRecord = await Leave.findOne({
          employee: emp._id,
          status: "Approved",
          startDate: { $lte: endOfDay },
          endDate:   { $gte: startOfDay },
        }).populate("leaveType", "code name").lean();

        if (leaveRecord) {
          const code = leaveRecord.leaveType
            ? ((leaveRecord.leaveType as any).code || leaveRecord.leaveTypeName)
            : leaveRecord.leaveTypeName;
          leaveNotes = leaveRecord.isHalfDay ? `H-${code}` : code;
        }
      }

      await Attendance.create({
        employee: emp._id,
        company: tenant._id,
        branch: emp.branch,
        department: emp.department,
        date: startOfDay,
        status: missingStatus,
        notes: leaveNotes,
        checkInMethod: "Manual",
      });

      markedCount++;
    }
  }

  logger.info({ markedCount }, "[CRON] Attendance check completed");
  return { markedCount };
}

export const startAttendanceCron = () => {
  cron.schedule(
    "0 12 * * *",
    async () => {
      logger.info("[CRON] Running daily attendance check for missing check-ins...");
      try {
        await runAttendanceCheck(1);
      } catch (error) {
        logger.error({ err: error }, "[CRON] Error running daily attendance check");
      }
    },
    {
      timezone: "Asia/Kolkata",
    }
  );

  logger.info("[CRON] Attendance cron job scheduled — runs daily at 12:00 PM IST.");
};

