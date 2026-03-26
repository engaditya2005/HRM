import cron from "node-cron";
import Employee from "../modules/employee/employee.model";
import Attendance from "../modules/attendence/attendance.model";
import Roster from "../modules/roster/roster.model";

export const startAttendanceCron = () => {
  // Run every day at 12:00 PM (Noon)
  cron.schedule("0 12 * * *", async () => {
    console.log("[CRON] Running daily attendance check for missing check-ins...");
    try {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      
      const startOfDay = new Date(yesterday.getTime());
      startOfDay.setHours(0, 0, 0, 0);

      const endOfDay = new Date(yesterday.getTime());
      endOfDay.setHours(23, 59, 59, 999);

      // Get all active employees
      const activeEmployees = await Employee.find({ isActive: true, isDeleted: false });

      for (const emp of activeEmployees) {
        // Only process employees who have a roster entry for yesterday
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
          // Scheduled (or default) -> Absent
          missingStatus = "Absent";
        }

        // Insert the missing record
        await Attendance.create({
          employee: emp._id,
          company: emp.company,
          branch: emp.branch,
          date: startOfDay, // Use start of day for consistency
          status: missingStatus,
          checkInMethod: "Manual", // Assuming Manual maps to system generated
        });
      }

      console.log("[CRON] Daily attendance check completed successfully!");
    } catch (error) {
      console.error("[CRON] Error running daily attendance check:", error);
    }
  });

  console.log("[CRON] Attendance cron job scheduled to run daily at 12:00 PM.");
};
