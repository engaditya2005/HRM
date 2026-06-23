import Attendance, { IAttendance } from "./attendance.model";
import Employee from "../employee/employee.model";
import Shift from "../shift/shift.model";
import Branch from "../branch/branch.model";
import Tenant from "../tenant/tenant.model";
import Roster from "../roster/roster.model";
import Leave from "../leave/leave.model";
import { Types } from "mongoose";
import { HttpStatusCode } from "axios";
import AppError from "../../errors/AppError";
import {
  getDefaultTimeZone,
  getNowInTimeZone,
  getStartOfDayInTimeZone,
  formatDateTimeInTimeZone,
} from "../../utils/timezone";

const STORAGE_TIMEZONE = process.env.APP_TIMEZONE || "Asia/Kolkata";
const getStorageNow = () => getNowInTimeZone(STORAGE_TIMEZONE);
const getStorageDayStart = (date: Date = new Date()) =>
  getStartOfDayInTimeZone(date, STORAGE_TIMEZONE);

function getDistanceMeters(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export class AttendanceService {
  static async checkIn(
    payload: Partial<IAttendance>,
    employeeId: Types.ObjectId,
    createdBy: Types.ObjectId
  ) {
    const today = getStorageDayStart();

    const employee = await Employee.findById(employeeId).populate('workShift').lean();
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
    }

    if (!employee.isActive || !employee.isOfferAccepted) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Request Failed",
        "Attendance cannot be marked. Employee profile is either inactive or onboarding has not been accepted/approved yet."
      );
    }

    // ── Web Attendance Guard ──────────────────────────────────────────────────
    if ((employee as any).webAttendanceEnabled === false) {
      throw new AppError(HttpStatusCode.Forbidden, "Request Failed", "Web/Mobile attendance is disabled for this employee.");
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
          const tenant = await Tenant.findById(employee.company).lean();
          if (tenant?.latitude !== undefined && tenant?.longitude !== undefined) {
            refLat = tenant.latitude; refLon = tenant.longitude; refRadius = tenant.radius ?? 10; refLabel = "office";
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

      /* ── Early Check-In Validation ── */
      if (!existingAttendance && shift) {
        let firstSlotStart: string | null = null;
        if (shift.type === "Break" && shift.slots?.length > 0) {
          firstSlotStart = shift.slots[0].startTime;
        } else if (shift.startTime) {
          firstSlotStart = shift.startTime;
        }

        if (firstSlotStart) {
          const [h, m] = firstSlotStart.split(":").map(Number);
          const timeZone = getDefaultTimeZone();
          const checkInOpenAt = getStartOfDayInTimeZone(new Date(), timeZone);
          checkInOpenAt.setHours(h, m, 0, 0);

          const earlyMins = Number(shift.earlyCheckInAllowed) || 0;
          checkInOpenAt.setMinutes(checkInOpenAt.getMinutes() - earlyMins);

          const nowLocal = getNowInTimeZone(timeZone);
          if (nowLocal < checkInOpenAt) {
            const diffMins = Math.ceil((checkInOpenAt.getTime() - nowLocal.getTime()) / 60000);
            throw new AppError(
              HttpStatusCode.BadRequest,
              "Request Failed",
              `Too early to check in! You can check in ${earlyMins > 0 ? earlyMins + ' mins before shift' : 'at shift start time'}. Please wait ${diffMins} more minute(s).`
            );
          }
        }
      }
    }

    // 3. Late Check Calculation (Only on first punch)
    const now = getStorageNow();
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
      if (!existingAttendance.checkIn) {
        // On-Leave placeholder record — employee actually came in, convert to real attendance
        
        // Check if employee has an approved half-day leave today
        const timeZone = getDefaultTimeZone();
        const dateStr = formatDateTimeInTimeZone(existingAttendance.date, timeZone);
        const [y, m, d] = dateStr.split(" ")[0].split("-").map(Number);
        const utcToday = new Date(Date.UTC(y, m - 1, d));

        const hasHalfDayLeave = await Leave.findOne({
          employee: employeeId,
          status: "Approved",
          isHalfDay: true,
          startDate: { $lte: utcToday },
          endDate: { $gte: utcToday },
        }).lean();

        return await Attendance.findByIdAndUpdate(
          existingAttendance._id,
          {
            $set: {
              checkIn: now,
              checkInLocation: payload.checkInLocation,
              checkInMethod: payload.checkInMethod || "Web",
              status: hasHalfDayLeave ? "On-Leave" : (isLate ? "Late" : "Present"),
              isLate,
              lateMinutes,
              employeeName: `${employee.firstName} ${employee.lastName}`,
              employeeCode: employee.employeeId,
              // Keep leave notes if it's a half-day leave
              notes: hasHalfDayLeave ? existingAttendance.notes : "",
              punches: [currentPunch],
            },
          },
          { new: true }
        );
      }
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
    const today = getStorageDayStart();

    // First try to find today's attendance record
    let attendance = await Attendance.findOne({
      employee: employeeId,
      date: today,
    });

    // If today has no checked-in record, check if yesterday had an active night shift
    if (!attendance || !attendance.checkIn) {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      const yesterdayAttendance = await Attendance.findOne({
        employee: employeeId,
        date: yesterday,
      });

      if (yesterdayAttendance && yesterdayAttendance.checkIn && !yesterdayAttendance.checkOut) {
        // Let's verify if yesterday's shift was a night shift
        const yesterdayRoster = await Roster.findOne({
          employee: employeeId,
          rosterDate: yesterday,
          isDeleted: false,
        }).populate('shift').lean();

        let yesterdayShift: any = yesterdayRoster?.shift;
        if (!yesterdayShift) {
          const employee = await Employee.findById(employeeId).populate('workShift').lean();
          if (employee?.workShift) {
            if (typeof employee.workShift === 'string' && employee.workShift !== "General") {
              yesterdayShift = await Shift.findOne({ company: employee.company, name: employee.workShift, isDeleted: false }).lean();
            } else if (typeof employee.workShift === 'object') {
              yesterdayShift = employee.workShift;
            }
          }
        }

        if (yesterdayShift) {
          let isNight = yesterdayShift.isNightShift;
          if (!isNight && yesterdayShift.startTime && yesterdayShift.endTime) {
            const [sh, sm] = yesterdayShift.startTime.split(':').map(Number);
            const [eh, em] = yesterdayShift.endTime.split(':').map(Number);
            if (eh * 60 + em < sh * 60 + sm) {
              isNight = true;
            }
          }
          if (isNight) {
            attendance = yesterdayAttendance;
          }
        }
      }
    }

    if (!attendance) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "You haven't checked in today!");
    }

    if (attendance.checkOut && !attendance.punches) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Already checked out for today!");
    }

    // Get shift details for calculation
    const employee = await Employee.findById(employeeId).populate('workShift').lean();
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
    }

    if (!employee.isActive || !employee.isOfferAccepted) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Request Failed",
        "Attendance cannot be marked. Employee profile is either inactive or onboarding has not been accepted/approved yet."
      );
    }

    // ── Web Attendance Guard ──────────────────────────────────────────────────
    if ((employee as any)?.webAttendanceEnabled === false) {
      throw new AppError(HttpStatusCode.Forbidden, "Request Failed", "Web/Mobile attendance is disabled for this employee.");
    }

    // Query roster for the specific date of the resolved attendance record
    const rosterForToday = await Roster.findOne({ employee: employeeId, rosterDate: attendance.date, isDeleted: false }).lean();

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
          const tenant = await Tenant.findById(empRecord?.company).lean();
          if (tenant?.latitude !== undefined && tenant?.longitude !== undefined) {
            refLat = tenant.latitude; refLon = tenant.longitude; refRadius = tenant.radius ?? 10; refLabel = "office";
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

    const now = getStorageNow();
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
      let totalMins = (eh * 60 + em) - (sh * 60 + sm);
      if (totalMins < 0) totalMins += 24 * 60; // Handle night shifts
      standardHours = Math.max(0, totalMins - shiftBreak) / 60;
      if (standardHours === 0 && totalMins > 0) standardHours = totalMins / 60; // Fallback if break >= shift duration
    }

    const overtimeHours = totalHours > standardHours ? totalHours - standardHours : 0;
    let status = attendance.status;

    // Check if employee has an approved half-day leave today
    const timeZone = getDefaultTimeZone();
    const dateStr = formatDateTimeInTimeZone(attendance.date, timeZone);
    const [y, m, d] = dateStr.split(" ")[0].split("-").map(Number);
    const utcToday = new Date(Date.UTC(y, m - 1, d));

    const hasHalfDayLeave = await Leave.findOne({
      employee: employeeId,
      status: "Approved",
      isHalfDay: true,
      startDate: { $lte: utcToday },
      endDate: { $gte: utcToday },
    }).lean();

    if (isFinalCheckout) {
      if (hasHalfDayLeave) {
        status = "On-Leave";
      } else if (isBreakShift) {
        if (totalHours === 0) {
          status = "Absent";
        } else if (status === "Half-Day") {
          status = "Present";
        }
      } else {
        if (totalHours < (standardHours / 2)) status = "Half-Day";
        if (totalHours === 0) status = "Absent";
      }
    }

    let allowedBreakMinutes = shift?.breakDurationMinutes || 0;
    if (isBreakShift && shift?.slots && shift.slots.length > 1) {
      allowedBreakMinutes = 0;
      for (let i = 0; i < shift.slots.length - 1; i++) {
        const currentSlot = shift.slots[i];
        const nextSlot = shift.slots[i + 1];
        if (currentSlot.endTime && nextSlot.startTime) {
          const [eh, em] = currentSlot.endTime.split(":").map(Number);
          const [sh, sm] = nextSlot.startTime.split(":").map(Number);
          let diff = (sh * 60 + sm) - (eh * 60 + em);
          if (diff < 0) diff += 24 * 60;
          allowedBreakMinutes += diff;
        }
      }
    }

    const updateData: any = {
      punches: allPunches,
      totalHours,
      breakDuration,
      shiftBreakAllowance: allowedBreakMinutes,
      overtimeHours,
      status,
    };

    if (isFinalCheckout) {
      updateData.checkOut = now;
      if (payload.checkOutLocation) {
        updateData.checkOutLocation = payload.checkOutLocation;
      }
      updateData.checkOutMethod = payload.checkOutMethod || "Web";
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

      // Overtime Evaluation
      const tenant = await Tenant.findById(employee.company).lean();
      if (tenant?.isOvertimeEnabled) {
        const minOtMinutes = tenant.otMinMinutes ?? 60;
        const isOtEligible = (overtimeHours * 60) >= minOtMinutes;

        if (isOtEligible && overtimeHours > 0) {
          if (tenant.otApprovalRequired) {
            updateData.otStatus = "PENDING";
            updateData.otApprovedHours = 0;
          } else {
            updateData.otStatus = "APPROVED";
            updateData.otApprovedHours = overtimeHours;
          }
        } else {
          updateData.otStatus = "NONE";
          updateData.otApprovedHours = 0;
        }
      } else {
        updateData.otStatus = "NONE";
        updateData.otApprovedHours = 0;
      }
    }

    return await Attendance.findByIdAndUpdate(attendance._id, updateData, { new: true });
  }

  /* =============================
          BREAK IN
     ============================= */
  static async breakIn(employeeId: Types.ObjectId) {
    const today = getStorageDayStart();

    // Must be checked in today
    const attendance = await Attendance.findOne({ employee: employeeId, date: today });
    if (!attendance || !attendance.checkIn) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "You must be checked in to start a break!");
    }
    if (attendance.checkOut) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "You have already checked out for today!");
    }

    // Only for Regular shifts — verify shift type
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
    if (shift?.type === 'Break') {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Break In/Out is only for Regular shifts!");
    }

    // Check no active break session (breakOut = null)
    const activeBreak = (attendance.breaks || []).find((b: any) => !b.breakOut);
    if (activeBreak) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "You are already on a break! Please break out first.");
    }

    const now = getStorageNow();
    const updated = await Attendance.findByIdAndUpdate(
      attendance._id,
      {
        $push: {
          breaks: { breakIn: now, breakOut: null, duration: 0 },
        },
        $set: { shiftBreakAllowance: shift?.breakDurationMinutes ?? 0 },
      },
      { new: true }
    );

    return {
      attendance: updated,
      breakIn: now,
      totalBreakUsed: updated?.totalBreakUsed || 0,
      allowedBreakMinutes: shift?.breakDurationMinutes ?? 60,
    };
  }

  /* =============================
          BREAK OUT
     ============================= */
  static async breakOut(employeeId: Types.ObjectId) {
    const today = getStorageDayStart();

    const attendance = await Attendance.findOne({ employee: employeeId, date: today });
    if (!attendance || !attendance.checkIn) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "You must be checked in to end a break!");
    }
    if (attendance.checkOut) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "You have already checked out for today!");
    }

    // Find active break session
    const breaks = (attendance.breaks as any[]) || [];
    const activeBreakIndex = breaks.findIndex((b: any) => !b.breakOut);
    if (activeBreakIndex === -1) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "You are not currently on a break!");
    }

    // Get shift for allowed break duration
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

    const allowedBreakMinutes: number = shift?.breakDurationMinutes ?? 60;
    const now = getStorageNow();
    const activeBreak = breaks[activeBreakIndex];
    const sessionDuration = Math.round((now.getTime() - new Date(activeBreak.breakIn).getTime()) / 60000);

    // Update this break session
    breaks[activeBreakIndex].breakOut = now;
    breaks[activeBreakIndex].duration = sessionDuration;

    // Recalculate total break used
    const newTotalBreakUsed = breaks.reduce((sum: number, b: any) => sum + (b.duration || 0), 0);

    // Calculate extra break beyond allowance
    const extraBreakMinutes = Math.max(0, newTotalBreakUsed - allowedBreakMinutes);

    // Adjust totalHours: deduct extra break from working hours
    let totalHours = attendance.totalHours || 0;
    if (extraBreakMinutes > 0 && attendance.checkIn) {
      // Recalculate from raw check-in time minus extra break
      const rawWorkMs = now.getTime() - new Date(attendance.checkIn).getTime();
      const rawWorkMinutes = rawWorkMs / 60000;
      totalHours = parseFloat(((rawWorkMinutes - extraBreakMinutes) / 60).toFixed(2));
    }

    const updatePayload: any = {
      breaks,
      totalBreakUsed: newTotalBreakUsed,
      shiftBreakAllowance: allowedBreakMinutes,
    };

    // Only update totalHours if extra break occurred
    if (extraBreakMinutes > 0) {
      updatePayload.totalHours = totalHours;
    }

    const updated = await Attendance.findByIdAndUpdate(attendance._id, updatePayload, { new: true });

    const limitReached = newTotalBreakUsed >= allowedBreakMinutes;
    const limitExceeded = newTotalBreakUsed > allowedBreakMinutes;

    return {
      attendance: updated,
      sessionDuration,
      totalBreakUsed: newTotalBreakUsed,
      allowedBreakMinutes,
      extraBreakMinutes,
      limitReached,
      limitExceeded,
      message: limitExceeded
        ? `Break limit exceeded! ${extraBreakMinutes} extra minutes will be deducted from your working hours.`
        : limitReached
          ? "Break limit reached! Any further breaks will be deducted from working hours."
          : "Break ended successfully.",
    };
  }

  /* =============================
          AUTO MARK MCO
     ============================= */
  static async autoMarkMCO(employeeId: Types.ObjectId) {
    const today = getStorageDayStart();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const checkRecordMCO = async (date: Date) => {
      const attendance = await Attendance.findOne({ employee: employeeId, date: date });
      if (!attendance) return null;
      if (!attendance.checkIn) return null;
      if (attendance.checkOut) return null;
      if (attendance.status === "MCO") return attendance;
      if (attendance.manualStatusOverride) return null;

      // Get shift
      const employee = await Employee.findById(employeeId).populate('workShift').lean();
      if (!employee) return null;

      // Skip today's MCO check if overtime is enabled
      const tenant = await Tenant.findById(employee.company).lean();
      const isToday = date.getTime() === today.getTime();
      if (tenant?.isOvertimeEnabled && isToday) {
        return null;
      }
      const rosterForDay = await Roster.findOne({ employee: employeeId, rosterDate: date, isDeleted: false }).lean();
      let shift: any = null;
      if (rosterForDay?.status === "Scheduled" && rosterForDay.shift) {
        shift = await Shift.findById(rosterForDay.shift).lean();
      }
      if (!shift && employee?.workShift) {
        if (typeof employee.workShift === 'string' && employee.workShift !== "General") {
          shift = await Shift.findOne({ company: employee.company, name: employee.workShift, isDeleted: false }).lean();
        } else if (typeof employee.workShift === 'object') {
          shift = employee.workShift;
        }
      }
      if (!shift) return null;

      // Determine checkout close time based on shift type
      const lateMins = shift.lateCheckOutAllowed || 0;
      const now = getStorageNow();
      const checkOutClosesAt = new Date(date);

      if (shift.type === 'Break' && Array.isArray(shift.slots) && shift.slots.length > 0) {
        // Break shift: use last slot's endTime
        const lastSlot = shift.slots[shift.slots.length - 1];
        if (!lastSlot?.endTime) return null;
        const [eh, em] = lastSlot.endTime.split(':').map(Number);
        checkOutClosesAt.setHours(eh, em + lateMins, 0, 0);
      } else if (shift.endTime) {
        // Regular shift: use shift.endTime
        const [eh, em] = shift.endTime.split(':').map(Number);
        checkOutClosesAt.setHours(eh, em + lateMins, 0, 0);
      } else {
        return null;
      }

      // Handle night shift crossover (if shift.isNightShift is true or shift ends on the next day)
      let isShiftNight = shift.isNightShift;
      if (!isShiftNight && shift.startTime && shift.endTime) {
        const [sh, sm] = shift.startTime.split(':').map(Number);
        const [eh, em] = shift.endTime.split(':').map(Number);
        if (eh * 60 + em < sh * 60 + sm) {
          isShiftNight = true;
        }
      }
      if (isShiftNight) {
        checkOutClosesAt.setDate(checkOutClosesAt.getDate() + 1);
      }

      if (now <= checkOutClosesAt) return null;

      const updated = await Attendance.findByIdAndUpdate(
        attendance._id,
        { status: "MCO" },
        { new: true }
      );
      return updated;
    };

    // Check yesterday's MCO first
    await checkRecordMCO(yesterday);
    // Then check today's MCO
    return await checkRecordMCO(today);
  }

  /* =============================
          GET TODAY'S ATTENDANCE
     ============================= */
  static async getTodayAttendance(employeeId: Types.ObjectId) {
    const today = getStorageDayStart();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    // Fetch yesterday's attendance and roster/shift
    const [yesterdayAttendance, yesterdayRoster] = await Promise.all([
      Attendance.findOne({
        employee: employeeId,
        date: yesterday,
      }).lean(),
      Roster.findOne({
        employee: employeeId,
        rosterDate: yesterday,
        isDeleted: false,
      }).populate('shift').lean()
    ]);

    let yesterdayShiftInfo: any = yesterdayRoster?.shift;
    if (yesterdayAttendance && yesterdayAttendance.checkIn && !yesterdayAttendance.checkOut) {
      if (!yesterdayShiftInfo) {
        const employee = await Employee.findById(employeeId)
          .select("workShift company")
          .populate("workShift")
          .lean<{ workShift?: any; company: Types.ObjectId } | null>();

        if (employee?.workShift) {
          if (typeof employee.workShift === "string" && employee.workShift !== "General") {
            yesterdayShiftInfo = await Shift.findOne({
              company: employee.company,
              name: employee.workShift,
              isActive: true,
              isDeleted: false,
            }).lean();
          } else if (typeof employee.workShift === "object" && employee.workShift !== null) {
            yesterdayShiftInfo = employee.workShift;
          }
        }
      }

      if (yesterdayShiftInfo) {
        let isNight = yesterdayShiftInfo.isNightShift;
        if (!isNight && yesterdayShiftInfo.startTime && yesterdayShiftInfo.endTime) {
          const [sh, sm] = yesterdayShiftInfo.startTime.split(':').map(Number);
          const [eh, em] = yesterdayShiftInfo.endTime.split(':').map(Number);
          if (eh * 60 + em < sh * 60 + sm) {
            isNight = true;
          }
        }

        if (isNight && yesterdayShiftInfo.endTime) {
          const [eh, em] = yesterdayShiftInfo.endTime.split(':').map(Number);
          const checkOutClosesAt = new Date(yesterday);
          checkOutClosesAt.setDate(checkOutClosesAt.getDate() + 1); // crossover day (i.e. today)
          checkOutClosesAt.setHours(eh, em, 0, 0);
          const lateMins = Number(yesterdayShiftInfo.lateCheckOutAllowed) || 0;
          checkOutClosesAt.setMinutes(checkOutClosesAt.getMinutes() + lateMins);

          const now = getStorageNow();
          if (now < checkOutClosesAt) {
            // Yesterday's night shift checkout window is still active, return yesterday's details
            return {
              attendance: yesterdayAttendance,
              shift: yesterdayShiftInfo || null,
              rosterStatus: yesterdayRoster?.status || 'Scheduled'
            };
          }
        }
      }
    }

    // Default: return today's attendance and shift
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

    let shiftInfo: any = roster?.shift;
    if (!shiftInfo) {
      const employee = await Employee.findById(employeeId)
        .select("workShift company")
        .populate("workShift")
        .lean<{ workShift?: any; company: Types.ObjectId } | null>();

      if (employee?.workShift) {
        if (typeof employee.workShift === "string" && employee.workShift !== "General") {
          shiftInfo = await Shift.findOne({
            company: employee.company,
            name: employee.workShift,
            isActive: true,
            isDeleted: false,
          }).lean();
        } else if (typeof employee.workShift === "object" && employee.workShift !== null) {
          shiftInfo = employee.workShift;
        }
      }
    }

    return {
      attendance,
      shift: shiftInfo || null,
      rosterStatus: roster?.status || 'Not scheduled'
    };
  }

  /* =============================
          BULK MCO CHECK
     ============================= */
  static async bulkAutoMarkMCO(startDate: Date, endDate: Date, filter: Record<string, any> = {}) {
    // Build MCO filter using only company/branch/employee from parent filter (ignore status/department)
    const mcoFilter: Record<string, any> = {
      date: { $gte: startDate, $lte: endDate },
      checkIn: { $ne: null },
      checkOut: null,
      status: { $ne: "MCO" },
      manualStatusOverride: { $ne: true },
    };
    // Copy relevant scope filters (company, branch, employee)
    if (filter.company) mcoFilter.company = filter.company;
    if (filter.branch) mcoFilter.branch = filter.branch;
    if (filter.employee) mcoFilter.employee = filter.employee;

    const pendingRecords = await Attendance.find(mcoFilter)
      .select("_id employee date status")
      .lean();

    if (pendingRecords.length === 0) return;

    const now = getStorageNow();

    for (const record of pendingRecords) {
      try {
        // ── Skip MCO if employee has any approved/pending leave for this day ──
        const leaveOnDay = await Leave.findOne({
          employee: record.employee,
          status: { $in: ["Approved", "Pending"] },
          startDate: { $lte: record.date },
          endDate: { $gte: record.date },
        }).select("_id").lean();
        if (leaveOnDay) continue; // Has leave → no MCO

        // Get employee's shift
        const employee = await Employee.findById(record.employee).populate('workShift').lean();
        if (!employee) continue;

        const rosterForDay = await Roster.findOne({
          employee: record.employee,
          rosterDate: record.date,
          isDeleted: false,
        }).lean();

        let shift: any = null;
        if (rosterForDay?.status === "Scheduled" && rosterForDay.shift) {
          shift = await Shift.findById(rosterForDay.shift).lean();
        }
        if (!shift && employee?.workShift) {
          if (typeof employee.workShift === 'string' && employee.workShift !== "General") {
            shift = await Shift.findOne({ company: employee.company, name: employee.workShift, isDeleted: false }).lean();
          } else if (typeof employee.workShift === 'object') {
            shift = employee.workShift;
          }
        }
        if (!shift) continue;

        // Determine checkout close time
        const lateMins = shift.lateCheckOutAllowed || 0;
        const checkOutClosesAt = new Date(record.date);

        if (shift.type === 'Break' && Array.isArray(shift.slots) && shift.slots.length > 0) {
          const lastSlot = shift.slots[shift.slots.length - 1];
          if (!lastSlot?.endTime) continue;
          const [eh, em] = lastSlot.endTime.split(':').map(Number);
          checkOutClosesAt.setHours(eh, em + lateMins, 0, 0);
        } else if (shift.endTime) {
          const [eh, em] = shift.endTime.split(':').map(Number);
          checkOutClosesAt.setHours(eh, em + lateMins, 0, 0);
        } else {
          continue;
        }

        // Handle night shift crossover (if shift.isNightShift is true or shift ends on the next day)
        let isShiftNight = shift.isNightShift;
        if (!isShiftNight && shift.startTime && shift.endTime) {
          const [sh, sm] = shift.startTime.split(':').map(Number);
          const [eh, em] = shift.endTime.split(':').map(Number);
          if (eh * 60 + em < sh * 60 + sm) {
            isShiftNight = true;
          }
        }
        if (isShiftNight) {
          checkOutClosesAt.setDate(checkOutClosesAt.getDate() + 1);
        }

        if (now > checkOutClosesAt) {
          await Attendance.findByIdAndUpdate(record._id, { status: "MCO" });
        }
      } catch (_err) {
        // Skip individual record errors, don't block the whole fetch
        continue;
      }
    }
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
    // Auto-mark MCO for eligible records before fetching
    try {
      await AttendanceService.bulkAutoMarkMCO(startDate, endDate, filter);
    } catch (_err) {
      // Don't fail the fetch if MCO check fails
    }

    const page = query.page || 1;
    const limit = query.limit || 31;
    const skip = (page - 1) * limit;

    const empScopeQuery: any = {
      isDeleted: false,
      isActive: true,
      isOfferAccepted: true,
    };
    if (filter.company) empScopeQuery.company = filter.company;
    if (filter.branch) empScopeQuery.branch = filter.branch;
    if (filter.department) empScopeQuery.department = filter.department;

    const validEmployees = await Employee.find(empScopeQuery).select("_id").lean();
    const validEmployeeIds = validEmployees.map((e) => e._id);

    const finalFilter: any = {
      ...filter,
      date: { $gte: startDate, $lte: endDate },
    };

    if (filter.employee) {
      const isEmployeeValid = validEmployeeIds.some(
        (id) => id.toString() === filter.employee.toString()
      );
      if (!isEmployeeValid) {
        finalFilter.employee = new Types.ObjectId();
      }
    } else {
      finalFilter.employee = { $in: validEmployeeIds };
    }

    const attendances = (await Attendance.find(finalFilter)
      .select("-__v")
      .populate({
        path: "employee",
        select: "employeeId firstName lastName email isOfferAccepted",
        match: { isDeleted: { $ne: true }, isOfferAccepted: true }
      })
      .populate("company", "name code")
      .populate("branch", "name code")
      .populate("department", "name code")
      .limit(limit)
      .skip(skip)
      .sort({ date: -1 })
      .lean()
    ).filter((a: any) => a.employee !== null);

    const total = await Attendance.countDocuments(finalFilter);

    // Aggregate counts for each status across the entire filtered range
    const statusCounts = await Attendance.aggregate([
      { $match: finalFilter },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]);

    const stats = {
      Present: 0,
      Absent: 0,
      Late: 0,
      "On-Leave": 0,
      MCO: 0,
    };

    statusCounts.forEach((item) => {
      if (item._id && item._id in stats) {
        stats[item._id as keyof typeof stats] = item.count;
      }
    });

    // Enrich On-Leave records that are missing notes (legacy records + cron-created records)
    // This backfills the leave type code (e.g. CL, DD) from the Leave collection in real-time.
    const onLeaveRecords = attendances.filter(
      (a: any) => a.status === "On-Leave" && !a.notes
    );
    if (onLeaveRecords.length > 0) {
      await Promise.all(
        onLeaveRecords.map(async (att: any) => {
          const attDate = new Date(att.date);
          // Add ±1 day buffer to handle timezone differences between
          // how attendance dates and leave start/endDate are stored
          const dayBefore = new Date(attDate); dayBefore.setDate(dayBefore.getDate() - 1);
          const dayAfter = new Date(attDate); dayAfter.setDate(dayAfter.getDate() + 1);

          const leaveRecord = await Leave.findOne({
            employee: att.employee?._id || att.employee,
            status: { $in: ["Pending", "Approved"] },
            startDate: { $lte: dayAfter },
            endDate: { $gte: dayBefore },
          })
            .populate("leaveType", "code name")
            .lean();

          if (leaveRecord) {
            const code = leaveRecord.leaveType
              ? ((leaveRecord.leaveType as any).code || leaveRecord.leaveTypeName)
              : leaveRecord.leaveTypeName;
            const noteValue = leaveRecord.isHalfDay ? `H-${code}` : code;
            att.notes = noteValue;
            // Persist so next fetch is instant
            await Attendance.findByIdAndUpdate(att._id, { notes: noteValue });
          }
        })
      );
    }

    return {
      attendances,
      total,
      page,
      totalPages: Math.ceil(total / limit),
      stats,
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

    // Enrich On-Leave records missing notes (backfill leave type code from Leave collection)
    const empOnLeave = attendances.filter((a: any) => a.status === "On-Leave" && !a.notes);
    if (empOnLeave.length > 0) {
      await Promise.all(
        empOnLeave.map(async (att: any) => {
          const attDate = new Date(att.date);
          const leaveRecord = await Leave.findOne({
            employee: employeeId,
            status: { $in: ["Pending", "Approved"] },
            startDate: { $lte: attDate },
            endDate: { $gte: attDate },
          })
            .populate("leaveType", "code name")
            .lean();

          if (leaveRecord) {
            const code = leaveRecord.leaveType
              ? ((leaveRecord.leaveType as any).code || leaveRecord.leaveTypeName)
              : leaveRecord.leaveTypeName;
            const noteValue = leaveRecord.isHalfDay ? `H-${code}` : code;
            att.notes = noteValue;
            await Attendance.findByIdAndUpdate(att._id, { notes: noteValue });
          }
        })
      );
    }

    return { attendances, summary };
  }

  /* =============================
          MARK ATTENDANCE (MANUAL)
     ============================= */
  static async markAttendance(
    payload: Partial<IAttendance>,
    createdBy: Types.ObjectId
  ) {
    const dateObj = getStorageDayStart(new Date(payload.date as Date));

    // Prevent same-day status update by admin — only allow from next day
    const today = getStorageDayStart();
    if (dateObj.getTime() === today.getTime()) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Same day attendance status cannot be updated. Please update from next day."
      );
    }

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
      if (existingAttendance.manualStatusOverride === true) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          "This attendance record has already been manually modified once and cannot be updated again."
        );
      }

      // Update existing — preserve snapshot if already set
      const updateData: any = {
        ...payload,
        ...snapshotFields,
        date: dateObj,
        isRegularized: true,
        regularizedBy: createdBy,
        regularizedAt: getStorageNow(),
        manualStatusOverride: true,
      };
      // Removed the fake checkOut assignment. MCO job now respects manualStatusOverride.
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
      manualStatusOverride: true,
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
        regularizedAt: getStorageNow(),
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
    const targetDate = getStorageDayStart(date || new Date());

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

  /* =============================
        BULK MARK ATTENDANCE
     ============================= */
  static async bulkMarkAttendance(payload: {
    employeeIds: string[];
    fromDate: string;
    toDate: string;
    status: "Present" | "Absent" | "Half-Day" | "Late" | "On-Leave" | "Holiday" | "Week-Off";
    notes?: string;
    companyId: Types.ObjectId;
    markedBy: Types.ObjectId;
  }) {
    const { employeeIds, fromDate, toDate, status, notes, companyId, markedBy } = payload;

    const start = getStartOfDayInTimeZone(new Date(fromDate), STORAGE_TIMEZONE);
    const end   = getStartOfDayInTimeZone(new Date(toDate),   STORAGE_TIMEZONE);

    if (start > end) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "fromDate must be before or equal to toDate.");
    }

    // Validate all employees belong to this company
    const employees = await Employee.find({
      _id: { $in: employeeIds },
      company: companyId,
      isDeleted: false,
    }).select("_id company branch").lean();

    if (employees.length === 0) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "No valid employees found.");
    }

    let markedCount = 0;
    let skippedCount = 0;

    // Iterate each day in range
    const current = new Date(start);
    while (current <= end) {
      const dateOnly = getStartOfDayInTimeZone(new Date(current), STORAGE_TIMEZONE);

      for (const emp of employees) {
        // Don't overwrite records that have an actual punch-in
        const existing = await Attendance.findOne({
          employee: emp._id,
          date: dateOnly,
          checkIn: { $exists: true },
        }).select("_id").lean();

        if (existing) {
          skippedCount++;
          current.setDate(current.getDate()); // no-op, continue
          continue;
        }

        await Attendance.findOneAndUpdate(
          { employee: emp._id, date: dateOnly },
          {
            $set: {
              status,
              notes: notes || undefined,
            },
            $setOnInsert: {
              employee: emp._id,
              company: emp.company,
              branch:  emp.branch,
              date: dateOnly,
              checkInMethod: "Manual",
              createdBy: markedBy,
            },
          },
          { upsert: true, new: true }
        );

        markedCount++;
      }

      current.setDate(current.getDate() + 1);
    }

    return { markedCount, skippedCount };
  }

  /* =============================
          OVERTIME MANAGEMENT
     ============================= */
  static async getOvertimeRequests(
    companyId: Types.ObjectId,
    queryParams: {
      status?: string;
      startDate?: string;
      endDate?: string;
      employeeId?: string;
      page?: number;
      limit?: number;
    }
  ) {
    const page = Number(queryParams.page) || 1;
    const limit = Number(queryParams.limit) || 10;
    const skip = (page - 1) * limit;

    const filter: any = {
      company: companyId,
      otStatus: { $in: ["PENDING", "APPROVED", "REJECTED"] },
    };

    if (queryParams.status) {
      filter.otStatus = queryParams.status;
    }

    if (queryParams.employeeId) {
      filter.employee = new Types.ObjectId(queryParams.employeeId);
    }

    if (queryParams.startDate && queryParams.endDate) {
      filter.date = {
        $gte: getStartOfDayInTimeZone(new Date(queryParams.startDate), STORAGE_TIMEZONE),
        $lte: getStartOfDayInTimeZone(new Date(queryParams.endDate), STORAGE_TIMEZONE),
      };
    }

    const [requests, total] = await Promise.all([
      Attendance.find(filter)
        .populate("employee", "firstName lastName employeeId email")
        .sort({ date: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Attendance.countDocuments(filter),
    ]);

    return {
      requests,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  static async updateOvertimeStatus(
    attendanceId: Types.ObjectId,
    updatePayload: {
      status: "APPROVED" | "REJECTED";
      approvedHours?: number;
      notes?: string;
      managerId: Types.ObjectId;
    }
  ) {
    const attendance = await Attendance.findById(attendanceId);
    if (!attendance) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Attendance record not found");
    }

    if (attendance.otStatus === "NONE") {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "This attendance record does not have any overtime logs to approve"
      );
    }

    const approvedHours =
      updatePayload.status === "APPROVED"
        ? updatePayload.approvedHours !== undefined
          ? updatePayload.approvedHours
          : attendance.overtimeHours || 0
        : 0;

    attendance.otStatus = updatePayload.status;
    attendance.otApprovedHours = approvedHours;
    attendance.otApprovedBy = updatePayload.managerId;
    if (updatePayload.notes) {
      attendance.otNotes = updatePayload.notes;
    }

    await attendance.save();
    return attendance;
  }
}
