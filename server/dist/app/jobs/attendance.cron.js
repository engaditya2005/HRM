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
            yesterday.setHours(0, 0, 0, 0);
            // Get all active employees
            const activeEmployees = await employee_model_1.default.find({ isActive: true, isDeleted: false });
            for (const emp of activeEmployees) {
                // 1. Check if an attendance record exists for yesterday
                const existingAttendance = await attendance_model_1.default.findOne({
                    employee: emp._id,
                    date: yesterday,
                });
                // If a record already exists (Present, On-Leave, Half-Day, Late, manual Absent), skip
                if (existingAttendance) {
                    continue;
                }
                // 2. Check Roster for yesterday to see if it was a Week-Off or Holiday
                const rosterEntry = await roster_model_1.default.findOne({
                    employee: emp._id,
                    rosterDate: yesterday,
                    isDeleted: false,
                });
                let missingStatus = "Absent";
                if (rosterEntry) {
                    if (rosterEntry.status === "Week-Off") {
                        missingStatus = "Week-Off";
                    }
                    else if (rosterEntry.status === "Holiday") {
                        missingStatus = "Holiday";
                    }
                }
                // 3. Insert the missing record
                await attendance_model_1.default.create({
                    employee: emp._id,
                    company: emp.company,
                    branch: emp.branch,
                    date: yesterday,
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
