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
        var _a, _b;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        // Check if already checked in today
        const existingAttendance = await attendance_model_1.default.findOne({
            employee: employeeId,
            date: today,
        });
        if (existingAttendance && existingAttendance.checkIn) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Already checked in for today!");
        }
        // Get employee details
        const employee = await employee_model_1.default.findById(employeeId);
        if (!employee) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
        }
        /* ── Geofence check for check-in ── */
        {
            const isRealTimeMethod = payload.checkInMethod === "Web" || payload.checkInMethod === "Mobile";
            const enforceGeofence = employee.geofenceEnabled && isRealTimeMethod;
            if (enforceGeofence) {
                // Use branch location if employee belongs to a branch, else fall back to company location
                let refLat;
                let refLon;
                let refRadius = 10;
                let refLabel = "office";
                if (employee.branch) {
                    const branch = await branch_model_1.default.findById(employee.branch).lean();
                    if (branch && branch.latitude !== undefined && branch.longitude !== undefined) {
                        refLat = branch.latitude;
                        refLon = branch.longitude;
                        refRadius = (_a = branch.radius) !== null && _a !== void 0 ? _a : 10;
                        refLabel = "branch";
                    }
                }
                else {
                    // Company Admin employee — use company location
                    const company = await company_model_1.default.findById(employee.company).lean();
                    if (company && company.latitude !== undefined && company.longitude !== undefined) {
                        refLat = company.latitude;
                        refLon = company.longitude;
                        refRadius = (_b = company.radius) !== null && _b !== void 0 ? _b : 10;
                        refLabel = "office";
                    }
                }
                if (refLat !== undefined && refLon !== undefined) {
                    console.log(`[Geofence DEBUG] Emp: ${employeeId}, Method: ${payload.checkInMethod}, Payload Location:`, payload.checkInLocation);
                    const location = payload.checkInLocation;
                    const empLat = location === null || location === void 0 ? void 0 : location.latitude;
                    const empLon = location === null || location === void 0 ? void 0 : location.longitude;
                    if (typeof empLat !== 'number' || typeof empLon !== 'number') {
                        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", `Location access is required for ${payload.checkInMethod || 'this'} check-in. Please allow location in your browser and try again.`);
                    }
                    const distance = getDistanceMeters(empLat, empLon, refLat, refLon);
                    if (distance > refRadius) {
                        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", `You are ${Math.round(distance)} m away from your ${refLabel}. You must be within ${refRadius} m to check in.`);
                    }
                }
            }
        }
        // Determine office start time from today's roster shift (preferred) or employee's assigned shift
        const now = new Date();
        const timeZone = (0, timezone_1.getDefaultTimeZone)();
        const nowLocal = (0, timezone_1.getNowInTimeZone)(timeZone);
        const rosterForToday = await roster_model_1.default.findOne({
            employee: employeeId,
            rosterDate: today,
            isDeleted: false,
        }).lean();
        let shift = null;
        if ((rosterForToday === null || rosterForToday === void 0 ? void 0 : rosterForToday.status) === "Scheduled" && rosterForToday.shift) {
            shift = await shift_model_1.default.findOne({
                _id: rosterForToday.shift,
                company: employee.company,
                isActive: true,
                isDeleted: false,
            }).lean();
        }
        if (!shift && employee.workShift && employee.workShift !== "General") {
            shift = await shift_model_1.default.findOne({
                company: employee.company,
                name: employee.workShift,
                isActive: true,
                isDeleted: false,
            }).lean();
        }
        // Only compute "Late" when an actual shift with a start time is configured.
        // Roster-less / shift-less employees get a simple "Present" — no late penalty.
        let isLate = false;
        let lateMinutes = 0;
        if (shift && shift.startTime) {
            const [h, m] = shift.startTime.split(":").map(Number);
            const gracePeriod = shift.gracePeriodMinutes || 0;
            const officeStartTime = (0, timezone_1.getStartOfDayInTimeZone)(now, timeZone);
            officeStartTime.setHours(h, m + gracePeriod, 0, 0);
            isLate = nowLocal > officeStartTime;
            lateMinutes = isLate
                ? Math.floor((nowLocal.getTime() - officeStartTime.getTime()) / 60000)
                : 0;
        }
        const attendanceData = {
            employee: employeeId,
            // Snapshot: store name so it's preserved even if employee is deleted later
            employeeName: `${employee.firstName} ${employee.lastName}`,
            employeeCode: employee.employeeId,
            company: employee.company,
            branch: employee.branch,
            department: employee.department,
            date: today,
            checkIn: now,
            checkInLocation: payload.checkInLocation,
            checkInImage: payload.checkInImage,
            checkInDevice: payload.checkInDevice,
            checkInMethod: payload.checkInMethod || "Mobile",
            status: isLate ? "Late" : "Present",
            isLate,
            lateMinutes,
            createdBy,
        };
        if (existingAttendance) {
            const updatedAttendance = await attendance_model_1.default.findByIdAndUpdate(existingAttendance._id, attendanceData, { new: true });
            return updatedAttendance;
        }
        const attendance = await attendance_model_1.default.create(attendanceData);
        return attendance;
    }
    /* =============================
            CHECK OUT
       ============================= */
    static async checkOut(payload, employeeId) {
        var _a, _b;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const attendance = await attendance_model_1.default.findOne({
            employee: employeeId,
            date: today,
        });
        if (!attendance) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "You haven't checked in today!");
        }
        if (attendance.checkOut) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Already checked out for today!");
        }
        /* ── Geofence check for check-out ── */
        {
            const empRecord = await employee_model_1.default.findById(employeeId).lean();
            const isRealTimeMethod = payload.checkOutMethod === "Web" || payload.checkOutMethod === "Mobile";
            const enforceGeofence = (empRecord === null || empRecord === void 0 ? void 0 : empRecord.geofenceEnabled) && isRealTimeMethod;
            if (enforceGeofence) {
                let refLat;
                let refLon;
                let refRadius = 10;
                let refLabel = "office";
                if (empRecord === null || empRecord === void 0 ? void 0 : empRecord.branch) {
                    const branch = await branch_model_1.default.findById(empRecord.branch).lean();
                    if (branch && branch.latitude !== undefined && branch.longitude !== undefined) {
                        refLat = branch.latitude;
                        refLon = branch.longitude;
                        refRadius = (_a = branch.radius) !== null && _a !== void 0 ? _a : 10;
                        refLabel = "branch";
                    }
                }
                else {
                    // Company Admin employee — use company location
                    const company = await company_model_1.default.findById(empRecord === null || empRecord === void 0 ? void 0 : empRecord.company).lean();
                    if (company && company.latitude !== undefined && company.longitude !== undefined) {
                        refLat = company.latitude;
                        refLon = company.longitude;
                        refRadius = (_b = company.radius) !== null && _b !== void 0 ? _b : 10;
                        refLabel = "office";
                    }
                }
                if (refLat !== undefined && refLon !== undefined) {
                    console.log(`[Geofence DEBUG] Emp: ${employeeId}, Method: ${payload.checkOutMethod}, Payload Location:`, payload.checkOutLocation);
                    const location = payload.checkOutLocation;
                    const empLat = location === null || location === void 0 ? void 0 : location.latitude;
                    const empLon = location === null || location === void 0 ? void 0 : location.longitude;
                    if (typeof empLat !== 'number' || typeof empLon !== 'number') {
                        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", `Location access is required for ${payload.checkOutMethod || 'this'} check-out. Please allow location in your browser and try again.`);
                    }
                    const distance = getDistanceMeters(empLat, empLon, refLat, refLon);
                    if (distance > refRadius) {
                        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", `You are ${Math.round(distance)} m away from your ${refLabel}. You must be within ${refRadius} m to check out.`);
                    }
                }
            }
        }
        const now = new Date();
        const timeZone = (0, timezone_1.getDefaultTimeZone)();
        const nowLocal = (0, timezone_1.getNowInTimeZone)(timeZone);
        // Determine office end time from today's roster shift (preferred) or employee's assigned shift
        let officeEndHour = 18; // default 6:00 PM
        let officeEndMinute = 0;
        let standardHours = 8;
        const employee2 = await employee_model_1.default.findById(employeeId).lean();
        let endShift = null;
        const rosterForToday = await roster_model_1.default.findOne({
            employee: employeeId,
            rosterDate: today,
            isDeleted: false,
        }).lean();
        if ((rosterForToday === null || rosterForToday === void 0 ? void 0 : rosterForToday.status) === "Scheduled" && rosterForToday.shift) {
            endShift = await shift_model_1.default.findOne({
                _id: rosterForToday.shift,
                company: employee2 === null || employee2 === void 0 ? void 0 : employee2.company,
                isActive: true,
                isDeleted: false,
            }).lean();
        }
        if (!endShift && (employee2 === null || employee2 === void 0 ? void 0 : employee2.workShift) && employee2.workShift !== "General") {
            endShift = await shift_model_1.default.findOne({
                company: employee2.company,
                name: employee2.workShift,
                isActive: true,
                isDeleted: false,
            }).lean();
        }
        if (endShift && endShift.endTime) {
            const [h, m] = endShift.endTime.split(":").map(Number);
            officeEndHour = h;
            officeEndMinute = m;
            // Calculate standard hours from shift start to end
            if (endShift.startTime) {
                const [sh, sm] = endShift.startTime.split(":").map(Number);
                const breakMins = endShift.breakDurationMinutes || 0;
                standardHours = ((h * 60 + m) - (sh * 60 + sm) - breakMins) / 60;
            }
        }
        const officeEndTime = (0, timezone_1.getStartOfDayInTimeZone)(now, timeZone);
        officeEndTime.setHours(officeEndHour, officeEndMinute, 0, 0);
        const isEarlyLeave = nowLocal < officeEndTime;
        const earlyLeaveMinutes = isEarlyLeave
            ? Math.floor((officeEndTime.getTime() - now.getTime()) / 60000)
            : 0;
        // Calculate total hours
        const checkInTime = attendance.checkIn;
        const totalMinutes = Math.floor((now.getTime() - checkInTime.getTime()) / 60000);
        const totalHours = parseFloat((totalMinutes / 60).toFixed(2));
        const overtimeHours = totalHours > standardHours ? totalHours - standardHours : 0;
        // Determine final status
        let status = attendance.status;
        if (totalHours < 4) {
            status = "Half-Day";
        }
        const updatedAttendance = await attendance_model_1.default.findByIdAndUpdate(attendance._id, {
            checkOut: now,
            checkOutLocation: payload.checkOutLocation,
            checkOutImage: payload.checkOutImage,
            checkOutDevice: payload.checkOutDevice,
            checkOutMethod: payload.checkOutMethod || "Mobile",
            totalHours,
            overtimeHours,
            isEarlyLeave,
            earlyLeaveMinutes,
            status,
        }, { new: true });
        return updatedAttendance;
    }
    /* =============================
            GET TODAY'S ATTENDANCE
       ============================= */
    static async getTodayAttendance(employeeId) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const attendance = await attendance_model_1.default.findOne({
            employee: employeeId,
            date: today,
        }).lean();
        return attendance;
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
            const updated = await attendance_model_1.default.findByIdAndUpdate(existingAttendance._id, {
                ...payload,
                ...snapshotFields,
                date: dateObj,
                checkInMethod: "Manual",
                isRegularized: true,
                regularizedBy: createdBy,
                regularizedAt: new Date(),
            }, { new: true });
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
