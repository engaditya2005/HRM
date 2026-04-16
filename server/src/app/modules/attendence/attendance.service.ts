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

    // Get employee details with populated workShift
    const employee = await Employee.findById(employeeId).populate('workShift').lean();
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
    }

    // 1. Determine Shift for today
    const rosterForToday = await Roster.findOne({
      employee: employeeId,
      rosterDate: today,
      isDeleted: false,
    }).lean();

    let shift: any = null;
    if (rosterForToday?.status === "Scheduled" && rosterForToday.shift) {
      shift = await Shift.findById(rosterForToday.shift).lean();
    }
    if (!shift && employee.workShift) {
      if (typeof employee.workShift === 'string' && employee.workShift !== "General") {
        shift = await Shift.findOne({ company: employee.company, name: employee.workShift, isDeleted: false }).lean();
      } else if (typeof employee.workShift === 'object') {
        shift = employee.workShift;
      }
    }

    const isBreakShift = shift?.type === 'Break';

    // 2. Validate existing attendance
    const existingAttendance = await Attendance.findOne({
      employee: employeeId,
      date: today,
    });

    if (existingAttendance) {
      if (!isBreakShift && existingAttendance.checkIn) {
        throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Already checked in for today!");
      }
      if (isBreakShift) {
        const lastPunch = existingAttendance.punches?.[existingAttendance.punches.length - 1];
        if (lastPunch && lastPunch.punchType === 'IN') {
          throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "You are already checked in. Please start your break first.");
        }
      }
    }

    /* ── Geofence check ── */
    {
      const isRealTimeMethod = payload.checkInMethod === "Web" || payload.checkInMethod === "Mobile";
      const enforceGeofence = employee.geofenceEnabled && isRealTimeMethod;

      if (enforceGeofence) {
        let refLat: number | undefined, refLon: number | undefined, refRadius = 10, refLabel = "office";

        if (employee.branch) {
          const branch = await Branch.findById(employee.branch).lean();
          if (branch?.latitude !== undefined && branch?.longitude !== undefined) {
            refLat = branch.latitude; refLon = branch.longitude; refRadius = branch.radius ?? 10; refLabel = "branch";
          }
        } else {
          const company = await Company.findById(employee.company).lean();
          if (company?.latitude !== undefined && company?.longitude !== undefined) {
            refLat = company.latitude; refLon = company.longitude; refRadius = company.radius ?? 10; refLabel = "office";
          }
        }

        if (refLat !== undefined && refLon !== undefined) {
          const location = payload.checkInLocation;
          if (typeof location?.latitude !== 'number' || typeof location?.longitude !== 'number') {
            throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Location access is required.");
          }
          const distance = getDistanceMeters(location.latitude, location.longitude, refLat, refLon);
          if (distance > refRadius) {
            throw new AppError(HttpStatusCode.BadRequest, "Request Failed", `Out of range (${Math.round(distance)}m). Range is ${refRadius}m.`);
          }
        }
      }
    }

    /* ── Location always required for Web/Mobile ── */
    if (payload.checkInMethod === "Web" || payload.checkInMethod === "Mobile") {
      const loc = payload.checkInLocation;
      if (typeof loc?.latitude !== 'number' || typeof loc?.longitude !== 'number') {
        throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Location access is required to check in. Please enable GPS and try again.");
      }
    }

    // 3. Late Check Calculation (Only on first punch)
    const now = new Date();
    const timeZone = getDefaultTimeZone();
    const nowLocal = getNowInTimeZone(timeZone);
    let isLate = false;
    let lateMinutes = 0;

    if (!existingAttendance && shift?.startTime) {
      const [h, m] = shift.startTime.split(":").map(Number);
      const gracePeriod = shift.gracePeriodMinutes || 0;
      const officeStartTime = getStartOfDayInTimeZone(now, timeZone);
      officeStartTime.setHours(h, m + gracePeriod, 0, 0);

      isLate = nowLocal > officeStartTime;
      lateMinutes = isLate ? Math.floor((nowLocal.getTime() - officeStartTime.getTime()) / 60000) : 0;
    }

    const currentPunch = {
      punchType: "IN" as const,
      time: now,
      location: payload.checkInLocation,
      method: payload.checkInMethod || "Web",
    };

    if (existingAttendance) {
      // Multiple Punch (Break shift Re-CheckIn)
      return await Attendance.findByIdAndUpdate(
        existingAttendance._id,
        { $push: { punches: currentPunch } },
        { new: true }
      );
    }

    // New Attendance Record
    return await Attendance.create({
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
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "You haven't checked in today!");
    }

    if (attendance.checkOut && !attendance.punches) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Already checked out for today!");
    }

    // Get shift details for calculation
    const employee = await Employee.findById(employeeId).populate('workShift').lean();
    const rosterForToday = await Roster.findOne({ employee: employeeId, rosterDate: today, isDeleted: false }).lean();
    
    let shift: any = null;
    if (rosterForToday?.status === "Scheduled" && rosterForToday.shift) {
      shift = await Shift.findById(rosterForToday.shift).lean();
    }
    if (!shift && employee?.workShift) {
       if (typeof employee.workShift === 'string' && employee.workShift !== "General") {
        shift = await Shift.findOne({ company: employee.company, name: employee.workShift, isDeleted: false }).lean();
      } else if (typeof employee.workShift === 'object') {
        shift = employee.workShift;
      }
    }

    const isBreakShift = shift?.type === 'Break';

    // For break shifts, ensure we are 'IN' currently
    if (isBreakShift) {
      const lastPunch = attendance.punches?.[attendance.punches.length - 1];
      if (!lastPunch || lastPunch.punchType !== 'IN') {
        throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "You are not currently checked in. Please re-check in first.");
      }
    }

    /* ── Geofence check for check-out ── */
    {
      const empRecord = await Employee.findById(employeeId).lean();
      const isRealTimeMethod = payload.checkOutMethod === "Web" || payload.checkOutMethod === "Mobile";
      const enforceGeofence = empRecord?.geofenceEnabled && isRealTimeMethod;

      if (enforceGeofence) {
        let refLat: number | undefined, refLon: number | undefined, refRadius = 10, refLabel = "office";

        if (empRecord?.branch) {
          const branch = await Branch.findById(empRecord.branch).lean();
          if (branch?.latitude !== undefined && branch?.longitude !== undefined) {
            refLat = branch.latitude; refLon = branch.longitude; refRadius = branch.radius ?? 10; refLabel = "branch";
          }
        } else {
          const company = await Company.findById(empRecord?.company).lean();
          if (company?.latitude !== undefined && company?.longitude !== undefined) {
            refLat = company.latitude; refLon = company.longitude; refRadius = company.radius ?? 10; refLabel = "office";
          }
        }

        if (refLat !== undefined && refLon !== undefined) {
          const location = payload.checkOutLocation;
          if (typeof location?.latitude !== 'number' || typeof location?.longitude !== 'number') {
            throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Location access is required.");
          }
          const distance = getDistanceMeters(location.latitude, location.longitude, refLat, refLon);
          if (distance > refRadius) {
            throw new AppError(HttpStatusCode.BadRequest, "Request Failed", `Out of range (${Math.round(distance)}m).`);
          }
        }
      }
    }

    const now = new Date();
    const currentPunch = {
      punchType: "OUT" as const,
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
       } else if (punch.punchType === 'OUT') {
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
    if (isBreakShift && shift?.slots) {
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
       if (totalHours < 4) status = "Half-Day";
       if (totalHours === 0) status = "Absent";
    }

    const updateData: any = {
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
       if (shift?.endTime) {
          const timeZone = getDefaultTimeZone();
          const officeEndTime = getStartOfDayInTimeZone(now, timeZone);
          const [eh, em] = shift.endTime.split(":").map(Number);
          officeEndTime.setHours(eh, em, 0, 0);
          const nowLocal = getNowInTimeZone(timeZone);
          
          if (nowLocal < officeEndTime) {
             updateData.isEarlyLeave = true;
             updateData.earlyLeaveMinutes = Math.floor((officeEndTime.getTime() - nowLocal.getTime()) / 60000);
          }
       }
    }

    return await Attendance.findByIdAndUpdate(attendance._id, updateData, { new: true });
  }

  /* =============================
          GET TODAY'S ATTENDANCE
     ============================= */
  static async getTodayAttendance(employeeId: Types.ObjectId) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [attendance, roster] = await Promise.all([
      Attendance.findOne({
        employee: employeeId,
        date: today,
      }).lean(),
      Roster.findOne({
        employee: employeeId,
        rosterDate: today,
        isDeleted: false,
      }).populate('shift').lean()
    ]);

    // If no roster, we could check employee's default shift (optional, but keep it consistent with check-in logic)
    let shiftInfo: any = roster?.shift;
    if (!shiftInfo) {
      const employee = await Employee.findById(employeeId).select('workShift company').lean();
      if (employee?.workShift && employee.workShift !== "General") {
        shiftInfo = await Shift.findOne({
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
      rosterStatus: roster?.status || 'Not scheduled'
    };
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
      const updateData: any = {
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
      const updated = await Attendance.findByIdAndUpdate(
        existingAttendance._id,
        updateData,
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
