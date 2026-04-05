"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startAttendanceCron = void 0;
exports.runAttendanceCheck = runAttendanceCheck;
const node_cron_1 = __importDefault(require("node-cron"));
const employee_model_1 = __importDefault(require("../modules/employee/employee.model"));
const attendance_model_1 = __importDefault(require("../modules/attendence/attendance.model"));
const roster_model_1 = __importDefault(require("../modules/roster/roster.model"));
const APP_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Kolkata";
/**
 * Same logic as attendance controller's zonedDateTimeToUtc —
 * converts wall-clock time in a given timezone to UTC Date.
 * Works correctly on BOTH UTC and IST servers.
 */
function zonedToUtc(year, month, day, h, m, s, ms, timeZone) {
    const dateUtc = new Date(Date.UTC(year, month - 1, day, h, m, s, ms));
    const utcStr = dateUtc.toLocaleString("en-US", { timeZone: "UTC" });
    const tzStr = dateUtc.toLocaleString("en-US", { timeZone });
    const offsetMs = (new Date(utcStr).getTime() - new Date(tzStr).getTime());
    return new Date(dateUtc.getTime() + offsetMs);
}
/**
 * Returns start/end of a day (in APP_TIMEZONE) as UTC Date objects for MongoDB.
 * @param daysAgo 0 = today, 1 = yesterday, etc.
 */
function getDayRange(daysAgo = 0) {
    var _a, _b, _c;
    const now = new Date();
    // Get today's date parts in APP_TIMEZONE using Intl
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: APP_TIMEZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(now);
    const year = Number((_a = parts.find((p) => p.type === "year")) === null || _a === void 0 ? void 0 : _a.value);
    const month = Number((_b = parts.find((p) => p.type === "month")) === null || _b === void 0 ? void 0 : _b.value);
    const day = Number((_c = parts.find((p) => p.type === "day")) === null || _c === void 0 ? void 0 : _c.value);
    // Subtract daysAgo (using UTC Date to avoid DST issues)
    const target = new Date(Date.UTC(year, month - 1, day - daysAgo));
    const y = target.getUTCFullYear();
    const m = target.getUTCMonth() + 1;
    const d = target.getUTCDate();
    const startOfDay = zonedToUtc(y, m, d, 0, 0, 0, 0, APP_TIMEZONE);
    const endOfDay = zonedToUtc(y, m, d, 23, 59, 59, 999, APP_TIMEZONE);
    return { startOfDay, endOfDay };
}
/**
 * Core logic — exported so it can be triggered manually via API for testing.
 * @param daysAgo - 1 = yesterday (default), 0 = today
 */
async function runAttendanceCheck(daysAgo = 1) {
    const { startOfDay, endOfDay } = getDayRange(daysAgo);
    console.log(`[CRON] Processing date range (IST): ${startOfDay.toISOString()} → ${endOfDay.toISOString()}`);
    const activeEmployees = await employee_model_1.default.find({ isActive: true, isDeleted: false });
    let markedCount = 0;
    for (const emp of activeEmployees) {
        // Check if employee already has attendance for this day
        const existingAttendance = await attendance_model_1.default.findOne({
            employee: emp._id,
            date: { $gte: startOfDay, $lte: endOfDay },
        });
        if (existingAttendance)
            continue; // Already has a record — skip
        // Check if a roster entry exists for this day
        const rosterEntry = await roster_model_1.default.findOne({
            employee: emp._id,
            rosterDate: { $gte: startOfDay, $lte: endOfDay },
            isDeleted: false,
        });
        let missingStatus = "Absent";
        if (rosterEntry) {
            // Employee has a roster → use roster status (Week-Off / Holiday / On-Leave / Absent)
            if (rosterEntry.status === "Week-Off")
                missingStatus = "Week-Off";
            else if (rosterEntry.status === "Holiday")
                missingStatus = "Holiday";
            else if (rosterEntry.status === "On-Leave")
                missingStatus = "On-Leave";
            // else: "Scheduled" with no check-in → Absent (default)
        }
        // If NO roster entry exists → employee has no shift/roster assigned.
        // They still need to check-in; if they didn't, mark Absent.
        // (missingStatus is already "Absent" → falls through)
        await attendance_model_1.default.create({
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
const startAttendanceCron = () => {
    // Run every day at 12:00 PM IST
    // With timezone: "Asia/Kolkata", "0 12 * * *" = 12:00 PM IST = 06:30 AM UTC
    node_cron_1.default.schedule("0 12 * * *", async () => {
        console.log("[CRON] Running daily attendance check for missing check-ins...");
        try {
            await runAttendanceCheck(1); // yesterday
        }
        catch (error) {
            console.error("[CRON] Error running daily attendance check:", error);
        }
    }, {
        timezone: "Asia/Kolkata",
    });
    console.log("[CRON] Attendance cron job scheduled — runs daily at 12:00 PM IST.");
};
exports.startAttendanceCron = startAttendanceCron;
