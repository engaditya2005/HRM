import cron from "node-cron";
import Employee from "../modules/employee/employee.model";
import Attendance from "../modules/attendence/attendance.model";
import Roster from "../modules/roster/roster.model";

// IST = UTC+5:30 → offset in ms
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Returns start and end of a given day in IST,
 * expressed as UTC Date objects (for MongoDB queries).
 * @param daysAgo - 0 = today IST, 1 = yesterday IST
 */
function getISTDayRange(daysAgo = 0): { startOfDay: Date; endOfDay: Date } {
  // Current moment in IST
  const nowUTC = new Date();
  const nowIST = new Date(nowUTC.getTime() + IST_OFFSET_MS);

  // Subtract days
  nowIST.setDate(nowIST.getDate() - daysAgo);

  // Set to midnight IST (start of day in IST)
  const startIST = new Date(nowIST);
  startIST.setHours(0, 0, 0, 0);

  const endIST = new Date(nowIST);
  endIST.setHours(23, 59, 59, 999);

  // Convert back to UTC for MongoDB
  const startOfDay = new Date(startIST.getTime() - IST_OFFSET_MS);
  const endOfDay = new Date(endIST.getTime() - IST_OFFSET_MS);

  return { startOfDay, endOfDay };
}

export const startAttendanceCron = () => {
  // Run every day at 12:00 PM IST (6:30 AM UTC)
  // node-cron uses server timezone; pass timezone explicitly for reliability
  cron.schedule(
    "30 6 * * *",
    async () => {
      console.log("[CRON] Running daily attendance check for missing check-ins...");
      try {
        // Process yesterday in IST
        const { startOfDay, endOfDay } = getISTDayRange(1);

        console.log(
          `[CRON] Processing date range: ${startOfDay.toISOString()} → ${endOfDay.toISOString()}`
        );

        // Get all active employees
        const activeEmployees = await Employee.find({ isActive: true, isDeleted: false });

        let markedCount = 0;

        for (const emp of activeEmployees) {
          // Only process employees who have a roster entry for yesterday (IST)
          const rosterEntry = await Roster.findOne({
            employee: emp._id,
            rosterDate: { $gte: startOfDay, $lte: endOfDay },
            isDeleted: false,
          });

          if (!rosterEntry) {
            continue;
          }

          // If attendance already exists, skip
          const existingAttendance = await Attendance.findOne({
            employee: emp._id,
            date: { $gte: startOfDay, $lte: endOfDay },
          });

          if (existingAttendance) {
            continue;
          }

          let missingStatus: "Absent" | "Week-Off" | "Holiday" | "On-Leave" = "Absent";

          if (rosterEntry.status === "Week-Off") {
            missingStatus = "Week-Off";
          } else if (rosterEntry.status === "Holiday") {
            missingStatus = "Holiday";
          } else if (rosterEntry.status === "On-Leave") {
            missingStatus = "On-Leave";
          } else {
            missingStatus = "Absent";
          }

          await Attendance.create({
            employee: emp._id,
            company: emp.company,
            branch: emp.branch,
            date: startOfDay,
            status: missingStatus,
            checkInMethod: "Manual",
          });

          markedCount++;
        }

        console.log(`[CRON] Daily attendance check completed. ${markedCount} absent records created.`);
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

