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
      yesterday.setHours(0, 0, 0, 0);

      // Get all active employees
      const activeEmployees = await Employee.find({ isActive: true, isDeleted: false });

      for (const emp of activeEmployees) {
        // 1. Check if an attendance record exists for yesterday
        const existingAttendance = await Attendance.findOne({
          employee: emp._id,
          date: yesterday,
        });

        // If a record already exists (Present, On-Leave, Half-Day, Late, manual Absent), skip
        if (existingAttendance) {
          continue;
        }

        // 2. Check Roster for yesterday to see if it was a Week-Off or Holiday
        const rosterEntry = await Roster.findOne({
          employee: emp._id,
          rosterDate: yesterday,
          isDeleted: false,
        });

        let missingStatus: "Absent" | "Week-Off" | "Holiday" = "Absent";

        if (rosterEntry) {
          if (rosterEntry.status === "Week-Off") {
            missingStatus = "Week-Off";
          } else if (rosterEntry.status === "Holiday") {
            missingStatus = "Holiday";
          }
        }

        // 3. Insert the missing record
        await Attendance.create({
          employee: emp._id,
          company: emp.company,
          branch: emp.branch,
          date: yesterday,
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
