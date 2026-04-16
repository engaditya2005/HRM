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
const tenant_model_1 = __importDefault(require("../modules/tenant/tenant.model"));
const logger_util_1 = require("../../core/utils/logger.util");
const APP_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Kolkata";
function zonedToUtc(year, month, day, h, m, s, ms, timeZone) {
    const dateUtc = new Date(Date.UTC(year, month - 1, day, h, m, s, ms));
    const utcStr = dateUtc.toLocaleString("en-US", { timeZone: "UTC" });
    const tzStr = dateUtc.toLocaleString("en-US", { timeZone });
    const offsetMs = (new Date(utcStr).getTime() - new Date(tzStr).getTime());
    return new Date(dateUtc.getTime() + offsetMs);
}
function getDayRange(daysAgo = 0) {
    var _a, _b, _c;
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: APP_TIMEZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(now);
    const year = Number((_a = parts.find((p) => p.type === "year")) === null || _a === void 0 ? void 0 : _a.value);
    const month = Number((_b = parts.find((p) => p.type === "month")) === null || _b === void 0 ? void 0 : _b.value);
    const day = Number((_c = parts.find((p) => p.type === "day")) === null || _c === void 0 ? void 0 : _c.value);
    const target = new Date(Date.UTC(year, month - 1, day - daysAgo));
    const y = target.getUTCFullYear();
    const m = target.getUTCMonth() + 1;
    const d = target.getUTCDate();
    const startOfDay = zonedToUtc(y, m, d, 0, 0, 0, 0, APP_TIMEZONE);
    const endOfDay = zonedToUtc(y, m, d, 23, 59, 59, 999, APP_TIMEZONE);
    return { startOfDay, endOfDay };
}
async function runAttendanceCheck(daysAgo = 1) {
    const { startOfDay, endOfDay } = getDayRange(daysAgo);
    logger_util_1.logger.info({ startOfDay: startOfDay.toISOString(), endOfDay: endOfDay.toISOString(), daysAgo }, "[CRON] Attendance check started");
    let markedCount = 0;
    const tenants = await tenant_model_1.default.find({ isActive: true, isDeleted: false })
        .select("_id name")
        .lean()
        .exec();
    for (const tenant of tenants) {
        const activeEmployees = await employee_model_1.default.find({
            company: tenant._id,
            isActive: true,
            isDeleted: false,
        })
            .select("_id company branch department")
            .lean()
            .exec();
        for (const emp of activeEmployees) {
            const existingAttendance = await attendance_model_1.default.findOne({
                company: tenant._id,
                employee: emp._id,
                date: { $gte: startOfDay, $lte: endOfDay },
            })
                .select("_id")
                .lean()
                .exec();
            if (existingAttendance)
                continue;
            const rosterEntry = await roster_model_1.default.findOne({
                company: tenant._id,
                employee: emp._id,
                rosterDate: { $gte: startOfDay, $lte: endOfDay },
                isDeleted: false,
            })
                .select("status")
                .lean()
                .exec();
            let missingStatus = "Absent";
            if (rosterEntry) {
                if (rosterEntry.status === "Week-Off")
                    missingStatus = "Week-Off";
                else if (rosterEntry.status === "Holiday")
                    missingStatus = "Holiday";
                else if (rosterEntry.status === "On-Leave")
                    missingStatus = "On-Leave";
            }
            await attendance_model_1.default.create({
                employee: emp._id,
                company: tenant._id,
                branch: emp.branch,
                department: emp.department,
                date: startOfDay,
                status: missingStatus,
                checkInMethod: "Manual",
            });
            markedCount++;
        }
    }
    logger_util_1.logger.info({ markedCount }, "[CRON] Attendance check completed");
    return { markedCount };
}
const startAttendanceCron = () => {
    node_cron_1.default.schedule("0 12 * * *", async () => {
        logger_util_1.logger.info("[CRON] Running daily attendance check for missing check-ins...");
        try {
            await runAttendanceCheck(1);
        }
        catch (error) {
            logger_util_1.logger.error({ err: error }, "[CRON] Error running daily attendance check");
        }
    }, {
        timezone: "Asia/Kolkata",
    });
    logger_util_1.logger.info("[CRON] Attendance cron job scheduled — runs daily at 12:00 PM IST.");
};
exports.startAttendanceCron = startAttendanceCron;
