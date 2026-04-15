"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BreakShiftService = void 0;
const attendancePunch_model_1 = __importDefault(require("./attendancePunch.model"));
const attendance_model_1 = __importDefault(require("../attendence/attendance.model"));
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const AppError_1 = __importDefault(require("../../errors/AppError"));
const axios_1 = require("axios");
const roster_model_1 = __importDefault(require("../roster/roster.model"));
/* ============================= */
/*         HELPER: Pair Punches  */
/* ============================= */
function buildPairs(sortedPunches) {
    const pairs = [];
    let slotIndex = 0;
    for (let i = 0; i < sortedPunches.length; i += 2) {
        const inPunch = sortedPunches[i];
        const outPunch = sortedPunches[i + 1] || null;
        if (inPunch.type !== "IN")
            continue; // safety check
        const durationMinutes = outPunch
            ? Math.floor((outPunch.timestamp.getTime() - inPunch.timestamp.getTime()) / 60000)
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
function calculateBreakMinutes(pairs) {
    let breakMinutes = 0;
    for (let i = 0; i < pairs.length - 1; i++) {
        const currentOut = pairs[i].out;
        const nextIn = pairs[i + 1].in;
        if (currentOut) {
            breakMinutes += Math.floor((nextIn.getTime() - currentOut.getTime()) / 60000);
        }
    }
    return breakMinutes;
}
/* ============================= */
/*           SERVICE             */
/* ============================= */
class BreakShiftService {
    /* =============================
            PUNCH (IN or OUT)
       ============================= */
    static async punch(employeeId, createdBy, payload) {
        const employee = await employee_model_1.default.findById(employeeId).lean();
        if (!employee) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
        }
        // Start of today (server local date)
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        // Get all today's punches sorted by timestamp
        const existingPunches = await attendancePunch_model_1.default.find({
            employee: employeeId,
            date: today,
        })
            .sort({ punchIndex: 1 })
            .lean();
        // Max 8 punches per day (4 IN + 4 OUT = ultra-flexible)
        const MAX_PUNCHES = 8;
        if (existingPunches.length >= MAX_PUNCHES) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", `Maximum ${MAX_PUNCHES} punches per day reached. Please contact your admin.`);
        }
        const punchIndex = existingPunches.length;
        // Auto-detect type: even index = IN, odd index = OUT
        const type = punchIndex % 2 === 0 ? "IN" : "OUT";
        const now = new Date();
        // Create the punch record
        const punch = await attendancePunch_model_1.default.create({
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
            await BreakShiftService._syncToAttendance(employeeId, employee.company, employee.branch, today, createdBy);
        }
        // If this is the very first punch (first IN) → create Attendance skeleton
        if (punchIndex === 0) {
            await BreakShiftService._ensureAttendanceRecord(employeeId, employee.company, employee.branch, today, now, createdBy);
        }
        return {
            punch,
            type,
            punchIndex,
            message: type === "IN"
                ? `Punched IN successfully at ${now.toLocaleTimeString()}`
                : `Punched OUT successfully at ${now.toLocaleTimeString()}`,
        };
    }
    /* =============================
        CREATE ATTENDANCE SKELETON
       ============================= */
    static async _ensureAttendanceRecord(employeeId, company, branch, date, checkInTime, createdBy) {
        const existing = await attendance_model_1.default.findOne({ employee: employeeId, date });
        if (!existing) {
            await attendance_model_1.default.create({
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
    static async _syncToAttendance(employeeId, company, branch, date, updatedBy) {
        const allPunches = await attendancePunch_model_1.default.find({
            employee: employeeId,
            date,
        })
            .sort({ punchIndex: 1 })
            .lean();
        if (!allPunches.length)
            return;
        const pairs = buildPairs(allPunches);
        const totalWorkedMinutes = pairs.reduce((sum, p) => sum + p.durationMinutes, 0);
        const totalHours = parseFloat((totalWorkedMinutes / 60).toFixed(2));
        const breakMinutes = calculateBreakMinutes(pairs);
        // Final status based on total worked time
        let status = "Present";
        if (totalHours < 4)
            status = "Half-Day";
        const firstIn = allPunches[0].timestamp;
        const lastOut = allPunches[allPunches.length - 1].timestamp;
        // Update existing Attendance record
        await attendance_model_1.default.findOneAndUpdate({ employee: employeeId, date }, {
            checkIn: firstIn,
            checkOut: lastOut,
            totalHours,
            breakDuration: breakMinutes,
            status,
            isEarlyLeave: false,
            // Store break info in notes for reference
            notes: `Split shift — ${pairs.length} slot(s), break: ${breakMinutes} min`,
        }, { upsert: true, new: true });
    }
    /* =============================
          GET TODAY'S PUNCHES
       ============================= */
    static async getTodayPunches(employeeId) {
        var _a;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const punches = await attendancePunch_model_1.default.find({
            employee: employeeId,
            date: today,
        })
            .sort({ punchIndex: 1 })
            .lean();
        // Check roster for today's shift
        const roster = await roster_model_1.default.findOne({ employee: employeeId, rosterDate: today }).populate("shift").lean();
        const allowMultiPunch = ((_a = roster === null || roster === void 0 ? void 0 : roster.shift) === null || _a === void 0 ? void 0 : _a.allowMultiPunch) || false;
        return BreakShiftService._buildSummary(punches, allowMultiPunch);
    }
    /* =============================
         GET PUNCHES BY DATE
       ============================= */
    static async getPunchesByDate(employeeId, date) {
        var _a;
        const dateOnly = new Date(date);
        dateOnly.setHours(0, 0, 0, 0);
        const punches = await attendancePunch_model_1.default.find({
            employee: employeeId,
            date: dateOnly,
        })
            .sort({ punchIndex: 1 })
            .lean();
        const roster = await roster_model_1.default.findOne({ employee: employeeId, rosterDate: dateOnly }).populate("shift").lean();
        const allowMultiPunch = ((_a = roster === null || roster === void 0 ? void 0 : roster.shift) === null || _a === void 0 ? void 0 : _a.allowMultiPunch) || false;
        return BreakShiftService._buildSummary(punches, allowMultiPunch);
    }
    /* =============================
          ADMIN: GET PUNCH HISTORY
       ============================= */
    static async getPunchHistory(filter, query = {}) {
        const page = query.page || 1;
        const limit = query.limit || 50;
        const skip = (page - 1) * limit;
        const punches = await attendancePunch_model_1.default.find(filter)
            .sort({ date: -1, punchIndex: 1 })
            .skip(skip)
            .limit(limit)
            .populate("employee", "employeeId firstName lastName email")
            .populate("company", "name code")
            .populate("branch", "name code")
            .lean();
        const total = await attendancePunch_model_1.default.countDocuments(filter);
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
    static async adminAddPunch(employeeId, date, timestamp, type, createdBy, reason, location) {
        const employee = await employee_model_1.default.findById(employeeId).lean();
        if (!employee) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
        }
        const dateOnly = new Date(date);
        dateOnly.setHours(0, 0, 0, 0);
        // Get current punches and determine index
        const existingPunches = await attendancePunch_model_1.default.find({
            employee: employeeId,
            date: dateOnly,
        })
            .sort({ punchIndex: 1 })
            .lean();
        // Validate: type must alternate (IN → OUT → IN → OUT)
        if (existingPunches.length > 0) {
            const lastPunch = existingPunches[existingPunches.length - 1];
            if (lastPunch.type === type) {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", `Last punch was also ${type}. Next punch must be ${type === "IN" ? "OUT" : "IN"}.`);
            }
        }
        const punchIndex = existingPunches.length;
        const punch = await attendancePunch_model_1.default.create({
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
        await BreakShiftService._syncToAttendance(employeeId, employee.company, employee.branch, dateOnly, createdBy);
        return punch;
    }
    /* =============================
        ADMIN: DELETE A PUNCH
       ============================= */
    static async adminDeletePunch(punchId, updatedBy) {
        const punch = await attendancePunch_model_1.default.findById(punchId).lean();
        if (!punch) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Punch record not found!");
        }
        await attendancePunch_model_1.default.findByIdAndDelete(punchId);
        // Re-index remaining punches for that employee+date
        const remaining = await attendancePunch_model_1.default.find({
            employee: punch.employee,
            date: punch.date,
        }).sort({ punchIndex: 1 });
        for (let i = 0; i < remaining.length; i++) {
            remaining[i].punchIndex = i;
            await remaining[i].save();
        }
        // Re-sync attendance
        const employee = await employee_model_1.default.findById(punch.employee).lean();
        if (employee) {
            await BreakShiftService._syncToAttendance(punch.employee, punch.company, punch.branch, punch.date, updatedBy);
        }
        return { message: "Punch deleted and attendance recalculated" };
    }
    /* =============================
         ADMIN: CORRECT A PUNCH
       ============================= */
    static async adminCorrectPunch(punchId, newTimestamp, reason, updatedBy) {
        const punch = await attendancePunch_model_1.default.findById(punchId);
        if (!punch) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Punch record not found!");
        }
        punch.timestamp = newTimestamp;
        punch.isManual = true;
        punch.manualReason = reason;
        await punch.save();
        // Re-sync attendance
        const employee = await employee_model_1.default.findById(punch.employee).lean();
        if (employee) {
            await BreakShiftService._syncToAttendance(punch.employee, punch.company, punch.branch, punch.date, updatedBy);
        }
        return punch;
    }
    /* =============================
          INTERNAL: BUILD SUMMARY
       ============================= */
    static _buildSummary(punches, allowMultiPunch) {
        const pairs = buildPairs(punches);
        const totalWorkedMinutes = pairs.reduce((sum, p) => sum + p.durationMinutes, 0);
        const totalHours = parseFloat((totalWorkedMinutes / 60).toFixed(2));
        const breakMinutes = calculateBreakMinutes(pairs);
        const hasMissedPunch = punches.length % 2 !== 0;
        let status = "Absent";
        if (punches.length > 0 && punches.length % 2 !== 0) {
            status = "In-Progress"; // odd = currently clocked in
        }
        else if (totalHours >= 4) {
            status = "Present";
        }
        else if (totalHours > 0) {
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
exports.BreakShiftService = BreakShiftService;
