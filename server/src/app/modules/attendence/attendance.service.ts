import Attendance, { IAttendance } from "./attendance.model";
import Employee from "../employee/employee.model";
import Shift from "../shift/shift.model";
import Branch from "../branch/branch.model";
import Company from "../company/company.model";
import Roster from "../roster/roster.model";
import { Types } from "mongoose";
import { HttpStatusCode } from "axios";
import AppError from "../../errors/AppError";
import {
  getDefaultTimeZone,
  getNowInTimeZone,
  getStartOfDayInTimeZone,
} from "../../utils/timezone";

/* =============================================
   Haversine formula – returns distance in meters
   ============================================= */
function getDistanceMeters(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const R = 6371000; // Earth radius in metres
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export class AttendanceService {
  /* =============================
          CHECK IN
     ============================= */
  static async checkIn(
    payload: Partial<IAttendance>,
    employeeId: Types.ObjectId,
    createdBy: Types.ObjectId
  ) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Check if already checked in today
    const existingAttendance = await Attendance.findOne({
      employee: employeeId,
      date: today,
    });

    if (existingAttendance && existingAttendance.checkIn) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Already checked in for today!"
      );
    }

    // Get employee details
    const employee = await Employee.findById(employeeId);
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
    }

    /* ── Geofence check for check-in ── */
    {
      const isRealTimeMethod = payload.checkInMethod === "Web" || payload.checkInMethod === "Mobile";
      const enforceGeofence = employee.geofenceEnabled && isRealTimeMethod;

      if (enforceGeofence) {
        // Use branch location if employee belongs to a branch, else fall back to company location
        let refLat: number | undefined;
        let refLon: number | undefined;
        let refRadius = 10;
        let refLabel = "office";

        if (employee.branch) {
          const branch = await Branch.findById(employee.branch).lean();
          if (branch && branch.latitude !== undefined && branch.longitude !== undefined) {
            refLat = branch.latitude;
            refLon = branch.longitude;
            refRadius = branch.radius ?? 10;
            refLabel = "branch";
          }
        } else {
          // Company Admin employee — use company location
          const company = await Company.findById(employee.company).lean();
          if (company && company.latitude !== undefined && company.longitude !== undefined) {
            refLat = company.latitude;
            refLon = company.longitude;
            refRadius = company.radius ?? 10;
            refLabel = "office";
          }
        }

        if (refLat !== undefined && refLon !== undefined) {
          console.log(`[Geofence DEBUG] Emp: ${employeeId}, Method: ${payload.checkInMethod}, Payload Location:`, payload.checkInLocation);
          const location = payload.checkInLocation;
          const empLat = location?.latitude;
          const empLon = location?.longitude;

          if (typeof empLat !== 'number' || typeof empLon !== 'number') {
            throw new AppError(
              HttpStatusCode.BadRequest,
              "Request Failed",
              `Location access is required for ${payload.checkInMethod || 'this'} check-in. Please allow location in your browser and try again.`
            );
          }

          const distance = getDistanceMeters(empLat, empLon, refLat, refLon);
          if (distance > refRadius) {
            throw new AppError(
              HttpStatusCode.BadRequest,
              "Request Failed",
              `You are ${Math.round(distance)} m away from your ${refLabel}. You must be within ${refRadius} m to check in.`
            );
          }
        }
      }
    }

    // Determine office start time from today's roster shift (preferred) or employee's assigned shift
    const now = new Date();
    const timeZone = getDefaultTimeZone();
    const nowLocal = getNowInTimeZone(timeZone);

    const rosterForToday = await Roster.findOne({
      employee: employeeId,
      rosterDate: today,
      isDeleted: false,
    }).lean();

    let shift: { startTime?: string; gracePeriodMinutes?: number } | null = null;

    if (rosterForToday?.status === "Scheduled" && rosterForToday.shift) {
      shift = await Shift.findOne({
        _id: rosterForToday.shift,
        company: employee.company,
        isActive: true,
        isDeleted: false,
      }).lean();
    }

    if (!shift && employee.workShift && employee.workShift !== "General") {
      shift = await Shift.findOne({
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
      const officeStartTime = getStartOfDayInTimeZone(now, timeZone);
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
      const updatedAttendance = await Attendance.findByIdAndUpdate(
        existingAttendance._id,
        attendanceData,
        { new: true }
      );
      return updatedAttendance;
    }

    const attendance = await Attendance.create(attendanceData);
    return attendance;
  }

  /* =============================
          CHECK OUT
     ============================= */
  static async checkOut(
    payload: Partial<IAttendance>,
    employeeId: Types.ObjectId
  ) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const attendance = await Attendance.findOne({
      employee: employeeId,
      date: today,
    });

    if (!attendance) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "You haven't checked in today!"
      );
    }

    if (attendance.checkOut) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Already checked out for today!"
      );
    }

    /* ── Geofence check for check-out ── */
    {
      const empRecord = await Employee.findById(employeeId).lean();
      const isRealTimeMethod = payload.checkOutMethod === "Web" || payload.checkOutMethod === "Mobile";
      const enforceGeofence = empRecord?.geofenceEnabled && isRealTimeMethod;

      if (enforceGeofence) {
        let refLat: number | undefined;
        let refLon: number | undefined;
        let refRadius = 10;
        let refLabel = "office";

        if (empRecord?.branch) {
          const branch = await Branch.findById(empRecord.branch).lean();
          if (branch && branch.latitude !== undefined && branch.longitude !== undefined) {
            refLat = branch.latitude;
            refLon = branch.longitude;
            refRadius = branch.radius ?? 10;
            refLabel = "branch";
          }
        } else {
          // Company Admin employee — use company location
          const company = await Company.findById(empRecord?.company).lean();
          if (company && company.latitude !== undefined && company.longitude !== undefined) {
            refLat = company.latitude;
            refLon = company.longitude;
            refRadius = company.radius ?? 10;
            refLabel = "office";
          }
        }

        if (refLat !== undefined && refLon !== undefined) {
          console.log(`[Geofence DEBUG] Emp: ${employeeId}, Method: ${payload.checkOutMethod}, Payload Location:`, payload.checkOutLocation);
          const location = payload.checkOutLocation;
          const empLat = location?.latitude;
          const empLon = location?.longitude;

          if (typeof empLat !== 'number' || typeof empLon !== 'number') {
            throw new AppError(
              HttpStatusCode.BadRequest,
              "Request Failed",
              `Location access is required for ${payload.checkOutMethod || 'this'} check-out. Please allow location in your browser and try again.`
            );
          }

          const distance = getDistanceMeters(empLat, empLon, refLat, refLon);
          if (distance > refRadius) {
            throw new AppError(
              HttpStatusCode.BadRequest,
              "Request Failed",
              `You are ${Math.round(distance)} m away from your ${refLabel}. You must be within ${refRadius} m to check out.`
            );
          }
        }
      }
    }

    const now = new Date();
    const timeZone = getDefaultTimeZone();
    const nowLocal = getNowInTimeZone(timeZone);

    // Determine office end time from today's roster shift (preferred) or employee's assigned shift
    let officeEndHour = 18;   // default 6:00 PM
    let officeEndMinute = 0;
    let standardHours = 8;

    const employee2 = await Employee.findById(employeeId).lean();
    let endShift: { startTime?: string; endTime?: string; breakDurationMinutes?: number } | null = null;

    const rosterForToday = await Roster.findOne({
      employee: employeeId,
      rosterDate: today,
      isDeleted: false,
    }).lean();

    if (rosterForToday?.status === "Scheduled" && rosterForToday.shift) {
      endShift = await Shift.findOne({
        _id: rosterForToday.shift,
        company: employee2?.company,
        isActive: true,
        isDeleted: false,
      }).lean();
    }

    if (!endShift && employee2?.workShift && employee2.workShift !== "General") {
      endShift = await Shift.findOne({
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

    const officeEndTime = getStartOfDayInTimeZone(now, timeZone);
    officeEndTime.setHours(officeEndHour, officeEndMinute, 0, 0);

    const isEarlyLeave = nowLocal < officeEndTime;
    const earlyLeaveMinutes = isEarlyLeave
      ? Math.floor((officeEndTime.getTime() - now.getTime()) / 60000)
      : 0;

    // Calculate total hours
    const checkInTime = attendance.checkIn as Date;
    const totalMinutes = Math.floor((now.getTime() - checkInTime.getTime()) / 60000);
    const totalHours = parseFloat((totalMinutes / 60).toFixed(2));

    const overtimeHours = totalHours > standardHours ? totalHours - standardHours : 0;

    // Determine final status
    let status = attendance.status;
    if (totalHours < 4) {
      status = "Half-Day";
    }

    const updatedAttendance = await Attendance.findByIdAndUpdate(
      attendance._id,
      {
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
      },
      { new: true }
    );

    return updatedAttendance;
  }

  /* =============================
          GET TODAY'S ATTENDANCE
     ============================= */
  static async getTodayAttendance(employeeId: Types.ObjectId) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const attendance = await Attendance.findOne({
      employee: employeeId,
      date: today,
    }).lean();

    return attendance;
  }

  /* =============================
          GET ATTENDANCE BY DATE RANGE
     ============================= */
  static async getAttendanceByDateRange(
    filter: Record<string, any>,
    startDate: Date,
    endDate: Date,
    query: { page?: number; limit?: number } = { page: 1, limit: 31 }
  ) {
    const page = query.page || 1;
    const limit = query.limit || 31;
    const skip = (page - 1) * limit;

    const finalFilter = {
      ...filter,
      date: { $gte: startDate, $lte: endDate },
    };

    const attendances = await Attendance.find(finalFilter)
      .select("-__v")
      .populate("employee", "employeeId firstName lastName email")
      .populate("company", "name code")
      .populate("branch", "name code")
      .populate("department", "name code")
      .limit(limit)
      .skip(skip)
      .sort({ date: -1 })
      .lean();

    const total = await Attendance.countDocuments(finalFilter);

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
  static async getEmployeeAttendance(
    employeeId: Types.ObjectId,
    month: number,
    year: number
  ) {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);
    endDate.setHours(23, 59, 59, 999);

    const attendances = await Attendance.find({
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
  static async markAttendance(
    payload: Partial<IAttendance>,
    createdBy: Types.ObjectId
  ) {
    const dateObj = new Date(payload.date as Date);
    dateObj.setHours(0, 0, 0, 0);

    // Fetch employee to save name snapshot
    const empDoc = await Employee.findById(payload.employee).select("firstName lastName employeeId").lean();
    const snapshotFields = empDoc
      ? { employeeName: `${empDoc.firstName} ${empDoc.lastName}`, employeeCode: empDoc.employeeId }
      : {};

    // Check if attendance already exists
    const existingAttendance = await Attendance.findOne({
      employee: payload.employee,
      date: dateObj,
    });

    if (existingAttendance) {
      // Update existing — preserve snapshot if already set
      const updated = await Attendance.findByIdAndUpdate(
        existingAttendance._id,
        {
          ...payload,
          ...snapshotFields,
          date: dateObj,
          checkInMethod: "Manual",
          isRegularized: true,
          regularizedBy: createdBy,
          regularizedAt: new Date(),
        },
        { new: true }
      );
      return updated;
    }

    // Create new
    const attendance = await Attendance.create({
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
  static async regularizeAttendance(
    _id: Types.ObjectId,
    payload: Partial<IAttendance>,
    regularizedBy: Types.ObjectId
  ) {
    const attendance = await Attendance.findByIdAndUpdate(
      _id,
      {
        ...payload,
        isRegularized: true,
        regularizedBy,
        regularizedAt: new Date(),
      },
      { new: true }
    );

    if (!attendance) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Attendance not found!"
      );
    }

    return attendance;
  }

  /* =============================
          GET ATTENDANCE STATS
     ============================= */
  static async getAttendanceStats(
    companyId: Types.ObjectId,
    date?: Date
  ) {
    const targetDate = date || new Date();
    targetDate.setHours(0, 0, 0, 0);

    const [present, absent, late, onLeave] = await Promise.all([
      Attendance.countDocuments({
        company: companyId,
        date: targetDate,
        status: { $in: ["Present", "Late"] },
      }),
      Attendance.countDocuments({
        company: companyId,
        date: targetDate,
        status: "Absent",
      }),
      Attendance.countDocuments({
        company: companyId,
        date: targetDate,
        isLate: true,
      }),
      Attendance.countDocuments({
        company: companyId,
        date: targetDate,
        status: "On-Leave",
      }),
    ]);

    return { present, absent, late, onLeave, date: targetDate };
  }
}
