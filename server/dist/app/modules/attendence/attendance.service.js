"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AttendanceService = void 0;
const attendance_model_1 = __importDefault(require("./attendance.model"));
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const shift_model_1 = __importDefault(require("../shift/shift.model"));
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
class AttendanceService {
    /* =============================
            CHECK IN
       ============================= */
    static async checkIn(payload, employeeId, createdBy) {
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
        // Determine office start time from employee's assigned shift
        const now = new Date();
        let officeStartHour = 9; // default 9:00 AM
        let officeStartMinute = 0;
        let gracePeriod = 0;
        if (employee.workShift && employee.workShift !== "General") {
            const shift = await shift_model_1.default.findOne({
                company: employee.company,
                name: employee.workShift,
                isActive: true,
                isDeleted: false,
            }).lean();
            if (shift && shift.startTime) {
                const [h, m] = shift.startTime.split(":").map(Number);
                officeStartHour = h;
                officeStartMinute = m;
                gracePeriod = shift.gracePeriodMinutes || 0;
            }
        }
        const officeStartTime = new Date();
        officeStartTime.setHours(officeStartHour, officeStartMinute + gracePeriod, 0, 0);
        const isLate = now > officeStartTime;
        const lateMinutes = isLate ? Math.floor((now.getTime() - officeStartTime.getTime()) / 60000) : 0;
        const attendanceData = {
            employee: employeeId,
            company: employee.company,
            branch: employee.branch,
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
        const now = new Date();
        // Determine office end time from employee's assigned shift
        let officeEndHour = 18; // default 6:00 PM
        let officeEndMinute = 0;
        let standardHours = 8;
        const employee2 = await employee_model_1.default.findById(employeeId).lean();
        if ((employee2 === null || employee2 === void 0 ? void 0 : employee2.workShift) && employee2.workShift !== "General") {
            const shift = await shift_model_1.default.findOne({
                company: employee2.company,
                name: employee2.workShift,
                isActive: true,
                isDeleted: false,
            }).lean();
            if (shift && shift.endTime) {
                const [h, m] = shift.endTime.split(":").map(Number);
                officeEndHour = h;
                officeEndMinute = m;
                // Calculate standard hours from shift start to end
                if (shift.startTime) {
                    const [sh, sm] = shift.startTime.split(":").map(Number);
                    const breakMins = shift.breakDurationMinutes || 0;
                    standardHours = ((h * 60 + m) - (sh * 60 + sm) - breakMins) / 60;
                }
            }
        }
        const officeEndTime = new Date();
        officeEndTime.setHours(officeEndHour, officeEndMinute, 0, 0);
        const isEarlyLeave = now < officeEndTime;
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
        // Check if attendance already exists
        const existingAttendance = await attendance_model_1.default.findOne({
            employee: payload.employee,
            date: dateObj,
        });
        if (existingAttendance) {
            // Update existing
            const updated = await attendance_model_1.default.findByIdAndUpdate(existingAttendance._id, {
                ...payload,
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
