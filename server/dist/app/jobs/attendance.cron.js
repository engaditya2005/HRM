"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startAttendanceCron = void 0;
const node_cron_1 = __importDefault(require("node-cron"));
const employee_model_1 = __importDefault(require("../modules/employee/employee.model"));
const attendance_model_1 = __importDefault(require("../modules/attendence/attendance.model"));
const roster_model_1 = __importDefault(require("../modules/roster/roster.model"));
const startAttendanceCron = () => {
    // Run every day at 12:00 PM (Noon)
    node_cron_1.default.schedule("0 12 * * *", async () => {
        console.log("[CRON] Running daily attendance check for missing check-ins...");
        try {
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            const startOfDay = new Date(yesterday.getTime());
            startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(yesterday.getTime());
            endOfDay.setHours(23, 59, 59, 999);
            // Get all active employees
            const activeEmployees = await employee_model_1.default.find({ isActive: true, isDeleted: false });
            for (const emp of activeEmployees) {
                // Only process employees who have a roster entry for yesterday
                const rosterEntry = await roster_model_1.default.findOne({
                    employee: emp._id,
                    rosterDate: { $gte: startOfDay, $lte: endOfDay },
                    isDeleted: false,
                });
                if (!rosterEntry) {
                    continue;
                }
                // If attendance already exists, skip
                const existingAttendance = await attendance_model_1.default.findOne({
                    employee: emp._id,
                    date: { $gte: startOfDay, $lte: endOfDay },
                });
                if (existingAttendance) {
                    continue;
                }
                let missingStatus = "Absent";
                if (rosterEntry.status === "Week-Off") {
                    missingStatus = "Week-Off";
                }
                else if (rosterEntry.status === "Holiday") {
                    missingStatus = "Holiday";
                }
                else if (rosterEntry.status === "On-Leave") {
                    missingStatus = "On-Leave";
                }
                else {
                    // Scheduled (or default) -> Absent
                    missingStatus = "Absent";
                }
                // Insert the missing record
                await attendance_model_1.default.create({
                    employee: emp._id,
                    company: emp.company,
                    branch: emp.branch,
                    date: startOfDay, // Use start of day for consistency
                    status: missingStatus,
                    checkInMethod: "Manual", // Assuming Manual maps to system generated
                });
            }
            console.log("[CRON] Daily attendance check completed successfully!");
        }
        catch (error) {
            console.error("[CRON] Error running daily attendance check:", error);
        }
    });
    console.log("[CRON] Attendance cron job scheduled to run daily at 12:00 PM.");
};
exports.startAttendanceCron = startAttendanceCron;
