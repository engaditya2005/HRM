import cron from "node-cron";
import Employee from "../modules/employee/employee.model";
import Attendance from "../modules/attendence/attendance.model";
import Roster from "../modules/roster/roster.model";

const APP_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Kolkata";

/**
 * Same logic as attendance controller's zonedDateTimeToUtc —
 * converts wall-clock time in a given timezone to UTC Date.
 * Works correctly on BOTH UTC and IST servers.
 */
function zonedToUtc(year: number, month: number, day: number, h: number, m: number, s: number, ms: number, timeZone: string): Date {
  const dateUtc = new Date(Date.UTC(year, month - 1, day, h, m, s, ms));
  const utcStr = dateUtc.toLocaleString("en-US", { timeZone: "UTC" });
  const tzStr  = dateUtc.toLocaleString("en-US", { timeZone });
  const offsetMs = (new Date(utcStr).getTime() - new Date(tzStr).getTime());
  return new Date(dateUtc.getTime() + offsetMs);
}

/**
 * Returns start/end of a day (in APP_TIMEZONE) as UTC Date objects for MongoDB.
 * @param daysAgo 0 = today, 1 = yesterday, etc.
 */
function getDayRange(daysAgo = 0): { startOfDay: Date; endOfDay: Date } {
  const now = new Date();

  // Get today's date parts in APP_TIMEZONE using Intl
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);

  const year  = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day   = Number(parts.find((p) => p.type === "day")?.value);

  // Subtract daysAgo (using UTC Date to avoid DST issues)
  const target = new Date(Date.UTC(year, month - 1, day - daysAgo));
  const y = target.getUTCFullYear();
  const m = target.getUTCMonth() + 1;
  const d = target.getUTCDate();

  const startOfDay = zonedToUtc(y, m, d,  0,  0,  0,   0, APP_TIMEZONE);
  const endOfDay   = zonedToUtc(y, m, d, 23, 59, 59, 999, APP_TIMEZONE);

  return { startOfDay, endOfDay };
}

/**
 * Core logic — exported so it can be triggered manually via API for testing.
 * @param daysAgo - 1 = yesterday (default), 0 = today
 */
export async function runAttendanceCheck(daysAgo = 1): Promise<{ markedCount: number }> {
  const { startOfDay, endOfDay } = getDayRange(daysAgo);

  console.log(
    `[CRON] Processing date range (IST): ${startOfDay.toISOString()} → ${endOfDay.toISOString()}`
  );

  const activeEmployees = await Employee.find({ isActive: true, isDeleted: false });
  let markedCount = 0;

  for (const emp of activeEmployees) {
    // Check if employee already has attendance for this day
    const existingAttendance = await Attendance.findOne({
      employee: emp._id,
      date: { $gte: startOfDay, $lte: endOfDay },
    });

    if (existingAttendance) continue; // Already has a record — skip

    // Check if a roster entry exists for this day
    const rosterEntry = await Roster.findOne({
      employee: emp._id,
      rosterDate: { $gte: startOfDay, $lte: endOfDay },
      isDeleted: false,
    });

    let missingStatus: "Absent" | "Week-Off" | "Holiday" | "On-Leave" = "Absent";

    if (rosterEntry) {
      // Employee has a roster → use roster status (Week-Off / Holiday / On-Leave / Absent)
      if (rosterEntry.status === "Week-Off") missingStatus = "Week-Off";
      else if (rosterEntry.status === "Holiday") missingStatus = "Holiday";
      else if (rosterEntry.status === "On-Leave") missingStatus = "On-Leave";
      // else: "Scheduled" with no check-in → Absent (default)
    }
    // If NO roster entry exists → employee has no shift/roster assigned.
    // They still need to check-in; if they didn't, mark Absent.
    // (missingStatus is already "Absent" → falls through)

    await Attendance.create({
      employee: emp._id,
      company: emp.company,
      branch: emp.branch,
      department: emp.department,
      date: startOfDay,
      status: missingStatus,
      checkInMethod: "Manual",
    });

    markedCount++;
  }

  console.log(`[CRON] Completed. ${markedCount} absent records created.`);
  return { markedCount };
}

export const startAttendanceCron = () => {
  // Run every day at 12:00 PM IST
  // With timezone: "Asia/Kolkata", "0 12 * * *" = 12:00 PM IST = 06:30 AM UTC
  cron.schedule(
    "0 12 * * *",
    async () => {
      console.log("[CRON] Running daily attendance check for missing check-ins...");
      try {
        await runAttendanceCheck(1); // yesterday
      } catch (error) {
        console.error("[CRON] Error running daily attendance check:", error);
      }
    },
    {
      timezone: "Asia/Kolkata",
    }
  );

  console.log("[CRON] Attendance cron job scheduled — runs daily at 12:00 PM IST.");
};

