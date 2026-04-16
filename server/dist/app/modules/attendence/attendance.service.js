"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AttendanceService = void 0;
const attendance_model_1 = __importDefault(require("./attendance.model"));
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const shift_model_1 = __importDefault(require("../shift/shift.model"));
const branch_model_1 = __importDefault(require("../branch/branch.model"));
const company_model_1 = __importDefault(require("../company/company.model"));
const roster_model_1 = __importDefault(require("../roster/roster.model"));
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
const timezone_1 = require("../../utils/timezone");
/* =============================================
   Haversine formula – returns distance in meters
   ============================================= */
function getDistanceMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000; // Earth radius in metres
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
class AttendanceService {
    /* =============================
            CHECK IN
       ============================= */
    static async checkIn(payload, employeeId, createdBy) {
        var _a, _b, _c;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        // Get employee details with populated workShift
        const employee = await employee_model_1.default.findById(employeeId).populate('workShift').lean();
        if (!employee) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
        }
        // 1. Determine Shift for today
        const rosterForToday = await roster_model_1.default.findOne({
            employee: employeeId,
            rosterDate: today,
            isDeleted: false,
        }).lean();
        let shift = null;
        if ((rosterForToday === null || rosterForToday === void 0 ? void 0 : rosterForToday.status) === "Scheduled" && rosterForToday.shift) {
            shift = await shift_model_1.default.findById(rosterForToday.shift).lean();
        }
        if (!shift && employee.workShift) {
            if (typeof employee.workShift === 'string' && employee.workShift !== "General") {
                shift = await shift_model_1.default.findOne({ company: employee.company, name: employee.workShift, isDeleted: false }).lean();
            }
            else if (typeof employee.workShift === 'object') {
                shift = employee.workShift;
            }
        }
        const isBreakShift = (shift === null || shift === void 0 ? void 0 : shift.type) === 'Break';
        // 2. Validate existing attendance
        const existingAttendance = await attendance_model_1.default.findOne({
            employee: employeeId,
            date: today,
        });
        if (existingAttendance) {
            if (!isBreakShift && existingAttendance.checkIn) {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Already checked in for today!");
            }
            if (isBreakShift) {
                const lastPunch = (_a = existingAttendance.punches) === null || _a === void 0 ? void 0 : _a[existingAttendance.punches.length - 1];
                if (lastPunch && lastPunch.punchType === 'IN') {
                    throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "You are already checked in. Please start your break first.");
                }
            }
        }
        /* ── Geofence check ── */
        {
            const isRealTimeMethod = payload.checkInMethod === "Web" || payload.checkInMethod === "Mobile";
            const enforceGeofence = employee.geofenceEnabled && isRealTimeMethod;
            if (enforceGeofence) {
                let refLat, refLon, refRadius = 10, refLabel = "office";
                if (employee.branch) {
                    const branch = await branch_model_1.default.findById(employee.branch).lean();
                    if ((branch === null || branch === void 0 ? void 0 : branch.latitude) !== undefined && (branch === null || branch === void 0 ? void 0 : branch.longitude) !== undefined) {
                        refLat = branch.latitude;
                        refLon = branch.longitude;
                        refRadius = (_b = branch.radius) !== null && _b !== void 0 ? _b : 10;
                        refLabel = "branch";
                    }
                }
                else {
                    const company = await company_model_1.default.findById(employee.company).lean();
                    if ((company === null || company === void 0 ? void 0 : company.latitude) !== undefined && (company === null || company === void 0 ? void 0 : company.longitude) !== undefined) {
                        refLat = company.latitude;
                        refLon = company.longitude;
                        refRadius = (_c = company.radius) !== null && _c !== void 0 ? _c : 10;
                        refLabel = "office";
                    }
                }
                if (refLat !== undefined && refLon !== undefined) {
                    const location = payload.checkInLocation;
                    if (typeof (location === null || location === void 0 ? void 0 : location.latitude) !== 'number' || typeof (location === null || location === void 0 ? void 0 : location.longitude) !== 'number') {
                        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Location access is required.");
                    }
                    const distance = getDistanceMeters(location.latitude, location.longitude, refLat, refLon);
                    if (distance > refRadius) {
                        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", `Out of range (${Math.round(distance)}m). Range is ${refRadius}m.`);
                    }
                }
            }
        }
        /* ── Location always required for Web/Mobile ── */
        if (payload.checkInMethod === "Web" || payload.checkInMethod === "Mobile") {
            const loc = payload.checkInLocation;
            if (typeof (loc === null || loc === void 0 ? void 0 : loc.latitude) !== 'number' || typeof (loc === null || loc === void 0 ? void 0 : loc.longitude) !== 'number') {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Location access is required to check in. Please enable GPS and try again.");
            }
        }
        // 3. Late Check Calculation (Only on first punch)
        const now = new Date();
        const timeZone = (0, timezone_1.getDefaultTimeZone)();
        const nowLocal = (0, timezone_1.getNowInTimeZone)(timeZone);
        let isLate = false;
        let lateMinutes = 0;
        if (!existingAttendance && (shift === null || shift === void 0 ? void 0 : shift.startTime)) {
            const [h, m] = shift.startTime.split(":").map(Number);
            const gracePeriod = shift.gracePeriodMinutes || 0;
            const officeStartTime = (0, timezone_1.getStartOfDayInTimeZone)(now, timeZone);
            officeStartTime.setHours(h, m + gracePeriod, 0, 0);
            isLate = nowLocal > officeStartTime;
            lateMinutes = isLate ? Math.floor((nowLocal.getTime() - officeStartTime.getTime()) / 60000) : 0;
        }
        const currentPunch = {
            punchType: "IN",
            time: now,
            location: payload.checkInLocation,
            method: payload.checkInMethod || "Web",
        };
        if (existingAttendance) {
            // Multiple Punch (Break shift Re-CheckIn)
            return await attendance_model_1.default.findByIdAndUpdate(existingAttendance._id, { $push: { punches: currentPunch } }, { new: true });
        }
        // New Attendance Record
        return await attendance_model_1.default.create({
            employee: employeeId,
            employeeName: `${employee.firstName} ${employee.lastName}`,
            employeeCode: employee.employeeId,
            company: employee.company,
            branch: employee.branch,
            department: employee.department,
            date: today,
            checkIn: now,
            checkInLocation: payload.checkInLocation,
            checkInMethod: payload.checkInMethod || "Web",
            punches: [currentPunch],
            status: isLate ? "Late" : "Present",
            isLate,
            lateMinutes,
            createdBy,
        });
    }
    /* =============================
            CHECK OUT
       ============================= */
    static async checkOut(payload, employeeId) {
        var _a, _b, _c;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const attendance = await attendance_model_1.default.findOne({
            employee: employeeId,
            date: today,
        });
        if (!attendance) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "You haven't checked in today!");
        }
        if (attendance.checkOut && !attendance.punches) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Already checked out for today!");
        }
        // Get shift details for calculation
        const employee = await employee_model_1.default.findById(employeeId).populate('workShift').lean();
        const rosterForToday = await roster_model_1.default.findOne({ employee: employeeId, rosterDate: today, isDeleted: false }).lean();
        let shift = null;
        if ((rosterForToday === null || rosterForToday === void 0 ? void 0 : rosterForToday.status) === "Scheduled" && rosterForToday.shift) {
            shift = await shift_model_1.default.findById(rosterForToday.shift).lean();
        }
        if (!shift && (employee === null || employee === void 0 ? void 0 : employee.workShift)) {
            if (typeof employee.workShift === 'string' && employee.workShift !== "General") {
                shift = await shift_model_1.default.findOne({ company: employee.company, name: employee.workShift, isDeleted: false }).lean();
            }
            else if (typeof employee.workShift === 'object') {
                shift = employee.workShift;
            }
        }
        const isBreakShift = (shift === null || shift === void 0 ? void 0 : shift.type) === 'Break';
        // For break shifts, ensure we are 'IN' currently
        if (isBreakShift) {
            const lastPunch = (_a = attendance.punches) === null || _a === void 0 ? void 0 : _a[attendance.punches.length - 1];
            if (!lastPunch || lastPunch.punchType !== 'IN') {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "You are not currently checked in. Please re-check in first.");
            }
        }
        /* ── Geofence check for check-out ── */
        {
            const empRecord = await employee_model_1.default.findById(employeeId).lean();
            const isRealTimeMethod = payload.checkOutMethod === "Web" || payload.checkOutMethod === "Mobile";
            const enforceGeofence = (empRecord === null || empRecord === void 0 ? void 0 : empRecord.geofenceEnabled) && isRealTimeMethod;
            if (enforceGeofence) {
                let refLat, refLon, refRadius = 10, refLabel = "office";
                if (empRecord === null || empRecord === void 0 ? void 0 : empRecord.branch) {
                    const branch = await branch_model_1.default.findById(empRecord.branch).lean();
                    if ((branch === null || branch === void 0 ? void 0 : branch.latitude) !== undefined && (branch === null || branch === void 0 ? void 0 : branch.longitude) !== undefined) {
                        refLat = branch.latitude;
                        refLon = branch.longitude;
                        refRadius = (_b = branch.radius) !== null && _b !== void 0 ? _b : 10;
                        refLabel = "branch";
                    }
                }
                else {
                    const company = await company_model_1.default.findById(empRecord === null || empRecord === void 0 ? void 0 : empRecord.company).lean();
                    if ((company === null || company === void 0 ? void 0 : company.latitude) !== undefined && (company === null || company === void 0 ? void 0 : company.longitude) !== undefined) {
                        refLat = company.latitude;
                        refLon = company.longitude;
                        refRadius = (_c = company.radius) !== null && _c !== void 0 ? _c : 10;
                        refLabel = "office";
                    }
                }
                if (refLat !== undefined && refLon !== undefined) {
                    const location = payload.checkOutLocation;
                    if (typeof (location === null || location === void 0 ? void 0 : location.latitude) !== 'number' || typeof (location === null || location === void 0 ? void 0 : location.longitude) !== 'number') {
                        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Location access is required.");
                    }
                    const distance = getDistanceMeters(location.latitude, location.longitude, refLat, refLon);
                    if (distance > refRadius) {
                        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", `Out of range (${Math.round(distance)}m).`);
                    }
                }
            }
        }
        const now = new Date();
        const currentPunch = {
            punchType: "OUT",
            time: now,
            location: payload.checkOutLocation,
            method: payload.checkOutMethod || "Web",
        };
        // Update punches
        const allPunches = [...(attendance.punches || []), currentPunch];
        // Calculate Hours
        let totalWorkMinutes = 0;
        let totalBreakMinutes = 0;
        for (let i = 0; i < allPunches.length; i++) {
            const punch = allPunches[i];
            if (punch.punchType === 'IN') {
                const nextPunch = allPunches[i + 1];
                if (nextPunch && nextPunch.punchType === 'OUT') {
                    totalWorkMinutes += (nextPunch.time.getTime() - punch.time.getTime()) / 60000;
                }
            }
            else if (punch.punchType === 'OUT') {
                const nextPunch = allPunches[i + 1];
                if (nextPunch && nextPunch.punchType === 'IN') {
                    totalBreakMinutes += (nextPunch.time.getTime() - punch.time.getTime()) / 60000;
                }
            }
        }
        const totalHours = parseFloat((totalWorkMinutes / 60).toFixed(2));
        const breakDuration = Math.round(totalBreakMinutes);
        // Determine if this is the FINAL checkout
        let isFinalCheckout = !isBreakShift;
        if (isBreakShift && (shift === null || shift === void 0 ? void 0 : shift.slots)) {
            const completedSlots = allPunches.filter(p => p.punchType === 'IN').length;
            if (completedSlots >= shift.slots.length) {
                isFinalCheckout = true;
            }
        }
        // Overtime & Status logic
        let standardHours = 8;
        if (shift && shift.startTime && shift.endTime) {
            const [sh, sm] = shift.startTime.split(":").map(Number);
            const [eh, em] = shift.endTime.split(":").map(Number);
            const shiftBreak = shift.breakDurationMinutes || 0;
            standardHours = ((eh * 60 + em) - (sh * 60 + sm) - shiftBreak) / 60;
        }
        const overtimeHours = totalHours > standardHours ? totalHours - standardHours : 0;
        let status = attendance.status;
        if (isFinalCheckout) {
            if (totalHours < 4)
                status = "Half-Day";
            if (totalHours === 0)
                status = "Absent";
        }
        const updateData = {
            punches: allPunches,
            totalHours,
            breakDuration,
            overtimeHours,
            status,
            checkOutLocation: payload.checkOutLocation,
            checkOutMethod: payload.checkOutMethod || "Web",
        };
        if (isFinalCheckout) {
            updateData.checkOut = now;
            if (shift === null || shift === void 0 ? void 0 : shift.endTime) {
                const timeZone = (0, timezone_1.getDefaultTimeZone)();
                const officeEndTime = (0, timezone_1.getStartOfDayInTimeZone)(now, timeZone);
                const [eh, em] = shift.endTime.split(":").map(Number);
                officeEndTime.setHours(eh, em, 0, 0);
                const nowLocal = (0, timezone_1.getNowInTimeZone)(timeZone);
                if (nowLocal < officeEndTime) {
                    updateData.isEarlyLeave = true;
                    updateData.earlyLeaveMinutes = Math.floor((officeEndTime.getTime() - nowLocal.getTime()) / 60000);
                }
            }
        }
        return await attendance_model_1.default.findByIdAndUpdate(attendance._id, updateData, { new: true });
    }
    /* =============================
            GET TODAY'S ATTENDANCE
       ============================= */
    static async getTodayAttendance(employeeId) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const [attendance, roster] = await Promise.all([
            attendance_model_1.default.findOne({
                employee: employeeId,
                date: today,
            }).lean(),
            roster_model_1.default.findOne({
                employee: employeeId,
                rosterDate: today,
                isDeleted: false,
            }).populate('shift').lean()
        ]);
        // If no roster, we could check employee's default shift (optional, but keep it consistent with check-in logic)
        let shiftInfo = roster === null || roster === void 0 ? void 0 : roster.shift;
        if (!shiftInfo) {
            const employee = await employee_model_1.default.findById(employeeId).select('workShift company').lean();
            if ((employee === null || employee === void 0 ? void 0 : employee.workShift) && employee.workShift !== "General") {
                shiftInfo = await shift_model_1.default.findOne({
                    company: employee.company,
                    name: employee.workShift,
                    isActive: true,
                    isDeleted: false,
                }).lean();
            }
        }
        return {
            attendance,
            shift: shiftInfo || null,
            rosterStatus: (roster === null || roster === void 0 ? void 0 : roster.status) || 'Not scheduled'
        };
    }
    /* =============================
            GET ATTENDANCE BY DATE RANGE
       ============================= */
    static async getAttendanceByDateRange(filter, startDate, endDate, query = { page: 1, limit: 31 }) {
        const page = query.page || 1;
        const limit = query.limit || 31;
        const skip = (page - 1) * limit;
        const finalFilter = {
            ...filter,
            date: { $gte: startDate, $lte: endDate },
        };
        const attendances = await attendance_model_1.default.find(finalFilter)
            .select("-__v")
            .populate("employee", "employeeId firstName lastName email")
            .populate("company", "name code")
            .populate("branch", "name code")
            .populate("department", "name code")
            .limit(limit)
            .skip(skip)
            .sort({ date: -1 })
            .lean();
        const total = await attendance_model_1.default.countDocuments(finalFilter);
        return {
            attendances,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    }
    /* =============================
            GET EMPLOYEE ATTENDANCE
       ============================= */
    static async getEmployeeAttendance(employeeId, month, year) {
        const startDate = new Date(year, month - 1, 1);
        const endDate = new Date(year, month, 0);
        endDate.setHours(23, 59, 59, 999);
        const attendances = await attendance_model_1.default.find({
            employee: employeeId,
            date: { $gte: startDate, $lte: endDate },
        })
            .select("-__v")
            .sort({ date: 1 })
            .lean();
        // Calculate summary
        const summary = {
            totalDays: endDate.getDate(),
            present: 0,
            absent: 0,
            halfDay: 0,
            late: 0,
            onLeave: 0,
            holiday: 0,
            weekOff: 0,
            totalHours: 0,
            totalBreakDuration: 0,
            averageHours: 0,
        };
        attendances.forEach((att) => {
            switch (att.status) {
                case "Present":
                    summary.present++;
                    break;
                case "Absent":
                    summary.absent++;
                    break;
                case "Half-Day":
                    summary.halfDay++;
                    break;
                case "Late":
                    summary.late++;
                    summary.present++; // Late is still present
                    break;
                case "On-Leave":
                    summary.onLeave++;
                    break;
                case "Holiday":
                    summary.holiday++;
                    break;
                case "Week-Off":
                    summary.weekOff++;
                    break;
            }
            summary.totalHours += att.totalHours || 0;
            summary.totalBreakDuration += att.breakDuration || 0;
        });
        summary.averageHours =
            summary.present > 0
                ? parseFloat((summary.totalHours / summary.present).toFixed(2))
                : 0;
        return { attendances, summary };
    }
    /* =============================
            MARK ATTENDANCE (MANUAL)
       ============================= */
    static async markAttendance(payload, createdBy) {
        const dateObj = new Date(payload.date);
        dateObj.setHours(0, 0, 0, 0);
        // Fetch employee to save name snapshot
        const empDoc = await employee_model_1.default.findById(payload.employee).select("firstName lastName employeeId").lean();
        const snapshotFields = empDoc
            ? { employeeName: `${empDoc.firstName} ${empDoc.lastName}`, employeeCode: empDoc.employeeId }
            : {};
        // Check if attendance already exists
        const existingAttendance = await attendance_model_1.default.findOne({
            employee: payload.employee,
            date: dateObj,
        });
        if (existingAttendance) {
            // Update existing — preserve snapshot if already set
            const updateData = {
                ...payload,
                ...snapshotFields,
                date: dateObj,
                isRegularized: true,
                regularizedBy: createdBy,
                regularizedAt: new Date(),
                manualStatusOverride: true,
            };
            // If status is being set manually and no checkout, set checkout = checkin so MCO won't re-trigger
            if (payload.status && payload.status !== 'MCO' && existingAttendance.checkIn && !existingAttendance.checkOut && !payload.checkOut) {
                updateData.checkOut = existingAttendance.checkIn;
            }
            const updated = await attendance_model_1.default.findByIdAndUpdate(existingAttendance._id, updateData, { new: true });
            return updated;
        }
        // Create new
        const attendance = await attendance_model_1.default.create({
            ...payload,
            ...snapshotFields,
            date: dateObj,
            checkInMethod: "Manual",
            createdBy,
        });
        return attendance;
    }
    /* =============================
            REGULARIZE ATTENDANCE
       ============================= */
    static async regularizeAttendance(_id, payload, regularizedBy) {
        const attendance = await attendance_model_1.default.findByIdAndUpdate(_id, {
            ...payload,
            isRegularized: true,
            regularizedBy,
            regularizedAt: new Date(),
        }, { new: true });
        if (!attendance) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Attendance not found!");
        }
        return attendance;
    }
    /* =============================
            GET ATTENDANCE STATS
       ============================= */
    static async getAttendanceStats(companyId, date) {
        const targetDate = date || new Date();
        targetDate.setHours(0, 0, 0, 0);
        const [present, absent, late, onLeave] = await Promise.all([
            attendance_model_1.default.countDocuments({
                company: companyId,
                date: targetDate,
                status: { $in: ["Present", "Late"] },
            }),
            attendance_model_1.default.countDocuments({
                company: companyId,
                date: targetDate,
                status: "Absent",
            }),
            attendance_model_1.default.countDocuments({
                company: companyId,
                date: targetDate,
                isLate: true,
            }),
            attendance_model_1.default.countDocuments({
                company: companyId,
                date: targetDate,
                status: "On-Leave",
            }),
        ]);
        return { present, absent, late, onLeave, date: targetDate };
    }
}
exports.AttendanceService = AttendanceService;
