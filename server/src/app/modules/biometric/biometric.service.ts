import Employee from "../employee/employee.model";
import BiometricPunchLog from "./biometric.model";
import BiometricDevice from "./biometric.device.model";
import Attendance from "../attendence/attendance.model";
import Shift from "../shift/shift.model";
import Roster from "../roster/roster.model";
import Branch from "../branch/branch.model";
import Tenant from "../tenant/tenant.model";

const getDeviceTimezoneOffsetMinutes = (): number => {
  const raw = process.env.BIOMETRIC_TIMEZONE_OFFSET_MINUTES;
  const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isNaN(parsed) ? 330 : parsed;
};

const getDayStartForOffset = (input: Date, offsetMinutes: number): Date => {
  const shifted = new Date(input.getTime() + offsetMinutes * 60 * 1000);
  shifted.setUTCHours(0, 0, 0, 0);
  return new Date(shifted.getTime() - offsetMinutes * 60 * 1000);
};

const getDateTimeForOffset = (
  dayStartForOffset: Date,
  hour: number,
  minute: number
): Date => {
  return new Date(
    dayStartForOffset.getTime() + (hour * 60 + minute) * 60 * 1000
  );
};

/**
 * eSSL Machine Punch States:
 *  0 = Check-In
 *  1 = Check-Out
 */

/**
 * processBiometricPunch
 * ----------------------
 * FLOW:
 *  1. Look up BiometricDevice by SN → get company + branch
 *  2. Find Employee by biometricId + company (scoped lookup)
 *  3. Create/Update Attendance record
 *
 * WHY company-scoped?
 *  EnrollNo "1" exists in every machine. Company A's machine has
 *  enroll "1" for Ravi, Company B's machine has enroll "1" for Priya.
 *  We MUST scope the employee lookup by company to avoid cross-company mix-up.
 */
export async function processBiometricPunch(
  deviceSN: string,
  enrollNo: string,
  punchTime: Date,
  punchState: number,
  verifyMethod: number,
  rawLine: string
) {
  // ── 1. Lookup device → company + branch ──────────────────────────────────
  const device = await BiometricDevice.findOne({
    serialNumber: deviceSN.toUpperCase(),
    isActive: true,
  }).lean();

  if (!device) {
    console.warn(
      `[Biometric] ⚠️  Unknown device SN: "${deviceSN}". ` +
      `Register this machine in Admin → Biometric Devices first.`
    );
    // Still save the raw log for later reprocessing after device is registered
    try {
      await BiometricPunchLog.create({
        deviceSN,
        enrollNo,
        punchTime,
        punchState,
        verifyMethod,
        rawLine,
        processed: false,
        processingStatus: "FAILED",
        blockReason: "device_not_registered",
        processingError: `Device SN "${deviceSN}" not registered in system`,
      });
    } catch (dupErr: any) {
      if (dupErr.code !== 11000) throw dupErr;
    }
    return { skipped: true, reason: "device_not_registered", deviceSN };
  }

  // Update device last seen time
  await BiometricDevice.findByIdAndUpdate(device._id, {
    lastSeenAt: new Date(),
    lastPunchAt: new Date(),
    $inc: { totalPunchesToday: 1 },
  });

  // ── 2. Save raw punch log (idempotent) ────────────────────────────────────
  let punchLog: any;
  try {
    punchLog = await BiometricPunchLog.create({
      deviceSN,
      enrollNo,
      punchTime,
      punchState,
      verifyMethod,
      rawLine,
      company: device.company,
      processed: false,
      processingStatus: "FAILED",
    });
  } catch (err: any) {
    if (err.code === 11000) {
      console.log(`[Biometric] ⏭️  Duplicate punch skipped: ${rawLine}`);
      return { skipped: true, reason: "duplicate" };
    }
    throw err;
  }

  // ── 3. Find Employee — SCOPED by company ─────────────────────────────────
  //
  //  LOOKUP PRIORITY:
  //   1st: Match by biometricId (custom field, if set separately)
  //   2nd: Match by employeeId  (HRM employee ID used directly in machine)
  //
  //  RECOMMENDED: Enter HRM Employee ID (e.g. EMP001) as the enroll number
  //  in the machine — no separate biometricId needed.
  //
  const baseFilter: any = {
    company: device.company,
    isDeleted: false,
    isActive: true,
  };
  if (device.branch) {
    baseFilter.branch = device.branch;
  }

  // Try biometricId first, then fall back to employeeId
  let matchedByEmployeeIdFallback = false;
  let employee = await Employee.findOne({
    ...baseFilter,
    biometricId: enrollNo,
  }).lean();

  if (!employee) {
    // Try matching HRM employeeId directly (case-insensitive)
    // Or try matching employeeId with an alphabetic prefix (e.g., EMP260002 matches 260002)
    employee = await Employee.findOne({
      ...baseFilter,
      $or: [
        { employeeId: { $regex: new RegExp(`^${enrollNo}$`, "i") } },
        { employeeId: { $regex: new RegExp(`^[a-zA-Z]+${enrollNo}$`, "i") } }
      ]
    }).lean();
    matchedByEmployeeIdFallback = Boolean(employee);
  }

  if (!employee) {
    const errMsg =
      `No active employee found with biometricId="${enrollNo}" ` +
      `in company "${device.company}"` +
      (device.branch ? ` branch "${device.branch}"` : "");

    await BiometricPunchLog.findByIdAndUpdate(punchLog._id, {
      processingStatus: "BLOCKED",
      blockReason: "employee_not_found",
      processingError: errMsg,
    });
    console.warn(`[Biometric] ❌ ${errMsg}`);
    return { skipped: true, reason: "employee_not_found", enrollNo };
  }
  const employeeRecord: any = employee;

  const normalizedEnrollNo = String(enrollNo).trim();
  const enrollmentStatus = employeeRecord.biometricEnrollmentStatus || "NOT_ENROLLED";
  const currentBiometricId = String(employeeRecord.biometricId || "").trim();
  const currentDeviceSN = String(employeeRecord.biometricDeviceSN || "").trim().toUpperCase();
  const normalizedDeviceSN = String(deviceSN).trim().toUpperCase();

  const shouldAutoEnroll =
    enrollmentStatus !== "ENROLLED" ||
    !currentBiometricId ||
    currentBiometricId !== normalizedEnrollNo ||
    !currentDeviceSN ||
    currentDeviceSN !== normalizedDeviceSN ||
    matchedByEmployeeIdFallback;

  if (shouldAutoEnroll) {
    // Ensure biometricId is not already owned by another active employee in same tenant/branch scope.
    const biometricIdOwner = await Employee.findOne({
      ...baseFilter,
      _id: { $ne: employeeRecord._id },
      biometricId: normalizedEnrollNo,
    })
      .select("_id employeeId")
      .lean();

    if (biometricIdOwner) {
      const errMsg =
        `Biometric ID "${normalizedEnrollNo}" is already mapped to employee "${biometricIdOwner.employeeId}"`;
      await BiometricPunchLog.findByIdAndUpdate(punchLog._id, {
        processingStatus: "BLOCKED",
        blockReason: "biometric_id_conflict",
        processingError: errMsg,
      });
      console.warn(`[Biometric] ❌ ${errMsg}`);
      return { skipped: true, reason: "biometric_id_conflict", enrollNo };
    }

    await Employee.updateOne(
      { _id: employeeRecord._id, company: employeeRecord.company, isDeleted: false },
      {
        $set: {
          biometricId: normalizedEnrollNo,
          biometricDeviceSN: normalizedDeviceSN,
          biometricEnrollmentStatus: "ENROLLED",
          biometricEnrolledAt: employeeRecord.biometricEnrolledAt || new Date(),
          biometricEnrollmentSource: "DEVICE",
          biometricEnrollmentNotes:
            employeeRecord.biometricEnrollmentNotes ||
            "Auto-enrolled from device punch",
        },
      }
    );
    employeeRecord.biometricId = normalizedEnrollNo;
    employeeRecord.biometricDeviceSN = normalizedDeviceSN;
    employeeRecord.biometricEnrollmentStatus = "ENROLLED";
    employeeRecord.biometricEnrolledAt =
      employeeRecord.biometricEnrolledAt || new Date();
    employeeRecord.biometricEnrollmentSource = "DEVICE";
    employeeRecord.biometricEnrollmentNotes =
      employeeRecord.biometricEnrollmentNotes || "Auto-enrolled from device punch";

    console.log(
      `[Biometric] ✅ Auto-enrolled ${employeeRecord.employeeId} from device punch (enrollNo=${normalizedEnrollNo}, device=${normalizedDeviceSN})`
    );
  }

  // ── 4. Get today's date (normalized to midnight) ──────────────────────────
  const timezoneOffsetMinutes = getDeviceTimezoneOffsetMinutes();
  const today = getDayStartForOffset(punchTime, timezoneOffsetMinutes);

  // ── 5. Get employee's shift ───────────────────────────────────────────────
  const rosterForToday = await Roster.findOne({
    employee: employeeRecord._id,
    rosterDate: today,
    isDeleted: false,
  }).lean();

  let shift: any = null;
  if (rosterForToday?.status === "Scheduled" && rosterForToday.shift) {
    shift = await Shift.findById(rosterForToday.shift).lean();
  }
  if (!shift && employeeRecord.workShift) {
    if (typeof employeeRecord.workShift === "string" && employeeRecord.workShift !== "General") {
      shift = await Shift.findOne({
        company: employeeRecord.company,
        name: employeeRecord.workShift,
        isDeleted: false,
      }).lean();
    }
  }

  const isBreakShift = shift?.type === "Break";

  // ── 6. Existing attendance for today ─────────────────────────────────────
  const attendance = await Attendance.findOne({
    employee: employeeRecord._id,
    date: today,
  });

  // ── 6b. Get location to use as punch location ─────────────────────────────
  //
  //  Priority:
  //   1. Device's branch lat/lng  (e.g. South Branch: 11.0168, 76.9558)
  //   2. Company/Tenant lat/lng   (if device has no branch / head office)
  //
  //  Each machine is registered with its specific branch or company,
  //  so the location will always be correct for that machine's placement.
  //
  let deviceLocation: { latitude: number; longitude: number; address: string } | undefined;

  if (device.branch) {
    // Machine is at a branch — use branch coordinates
    const branchDoc = await Branch.findById(device.branch).lean();
    if (branchDoc?.latitude !== undefined && branchDoc?.longitude !== undefined) {
      deviceLocation = {
        latitude: branchDoc.latitude,
        longitude: branchDoc.longitude,
        address: `${branchDoc.name} (Biometric)`,
      };
    }
  }

  if (!deviceLocation) {
    // No branch or branch has no coordinates — fall back to company location
    const tenantDoc = await Tenant.findById(device.company).lean();
    if ((tenantDoc as any)?.latitude !== undefined && (tenantDoc as any)?.longitude !== undefined) {
      deviceLocation = {
        latitude: (tenantDoc as any).latitude,
        longitude: (tenantDoc as any).longitude,
        address: `${(tenantDoc as any).name} HQ (Biometric)`,
      };
    }
  }

  // ── 7. Route by punch state ───────────────────────────────────────────────
  try {
    let result: any;

    let actualPunchState = punchState;
    
    // ✅ Handle eSSL 255 (Auto mode)
    if (punchState === 255) {
      if (!attendance || !attendance.checkIn) {
        actualPunchState = 0; // IN
      } else {
        const lastPunch = attendance.punches?.[attendance.punches.length - 1];
        actualPunchState =
          !lastPunch || lastPunch.punchType === "OUT" ? 0 : 1;
      }
    }
    
    // ✅ Safety fallback (kabhi bhi unknown na jaye)
    if (![0, 1].includes(actualPunchState)) {
      actualPunchState = 0;
    }

    if (actualPunchState === 0) {
      result = await handleBiometricCheckIn(
        employeeRecord, shift, isBreakShift, attendance,
        punchTime, today, deviceSN, deviceLocation
      );
    } else if (actualPunchState === 1) {
      result = await handleBiometricCheckOut(
        employeeRecord, shift, isBreakShift, attendance,
        punchTime, deviceSN, deviceLocation
      );
      if (!result) {
        await BiometricPunchLog.findByIdAndUpdate(punchLog._id, {
          processingStatus: "BLOCKED",
          blockReason: "checkout_without_checkin",
          processingError: `OUT punch received without matching check-in for employee "${employeeRecord.employeeId}"`,
        });
        return { skipped: true, reason: "checkout_without_checkin", enrollNo };
      }
    } else {
      await BiometricPunchLog.findByIdAndUpdate(punchLog._id, {
        processingStatus: "FAILED",
        blockReason: "unknown_punch_state",
        processingError: `Unknown punch state: ${punchState}`,
      });
      return { skipped: true, reason: "unknown_punch_state", punchState };
    }

    // ── 8. Mark processed ────────────────────────────────────────────────────
    await BiometricPunchLog.findByIdAndUpdate(punchLog._id, {
      processed: true,
      processingStatus: "PROCESSED",
      blockReason: null,
      processingError: null,
      attendanceId: result?._id,
    });

    return { success: true, enrollNo, employee: employeeRecord.employeeId, attendance: result };
  } catch (err: any) {
    await BiometricPunchLog.findByIdAndUpdate(punchLog._id, {
      processingStatus: "FAILED",
      blockReason: "processing_error",
      processingError: err.message,
    });
    console.error(`[Biometric] ❌ Processing error for enrollNo=${enrollNo}:`, err.message);
    return { skipped: true, reason: "processing_error", error: err.message };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  CHECK IN via Biometric
// ─────────────────────────────────────────────────────────────────────────────
async function handleBiometricCheckIn(
  employee: any,
  shift: any,
  isBreakShift: boolean,
  attendance: any,
  punchTime: Date,
  today: Date,
  deviceSN: string,
  deviceLocation?: { latitude: number; longitude: number; address: string }
) {
  // Normal shift: already checked in → skip duplicate
  if (attendance && !isBreakShift && attendance.checkIn) {
    console.log(`[Biometric] ⏭️  ${employee.employeeId} already checked in — skip`);
    return attendance;
  }

  // Break shift: last punch is already IN → skip
  if (isBreakShift && attendance) {
    const lastPunch = attendance.punches?.[attendance.punches.length - 1];
    if (lastPunch?.punchType === "IN") {
      console.log(`[Biometric] ⏭️  Break shift already IN — skip`);
      return attendance;
    }
  }

  // Late check
  let isLate = false;
  let lateMinutes = 0;
  if (!attendance && shift?.startTime) {
    const [h, m] = shift.startTime.split(":").map(Number);
    const gracePeriod = shift.gracePeriodMinutes || 0;
    const shiftStart = getDateTimeForOffset(
      today,
      h,
      m + gracePeriod
    );
    isLate = punchTime > shiftStart;
    lateMinutes = isLate
      ? Math.floor((punchTime.getTime() - shiftStart.getTime()) / 60000)
      : 0;
  }

  const currentPunch = {
    punchType: "IN" as const,
    time: punchTime,
    method: "Biometric",
    note: `Device: ${deviceSN}`,
  };

  if (attendance) {
    return await Attendance.findByIdAndUpdate(
      attendance._id,
      { $push: { punches: currentPunch } },
      { new: true }
    );
  }

  // New record
  return await Attendance.create({
    employee: employee._id,
    employeeName: `${employee.firstName} ${employee.lastName}`,
    employeeCode: employee.employeeId,
    company: employee.company,
    branch: employee.branch,
    department: employee.department,
    date: today,
    checkIn: punchTime,
    checkInMethod: "Biometric",
    checkInDevice: deviceSN,
    checkInLocation: deviceLocation,      // ← branch location
    punches: [currentPunch],
    status: isLate ? "Late" : "Present",
    isLate,
    lateMinutes,
    createdBy: employee._id,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
//  CHECK OUT via Biometric
// ─────────────────────────────────────────────────────────────────────────────
async function handleBiometricCheckOut(
  employee: any,
  shift: any,
  isBreakShift: boolean,
  attendance: any,
  punchTime: Date,
  deviceSN: string,
  deviceLocation?: { latitude: number; longitude: number; address: string }
) {
  if (!attendance) {
    console.warn(`[Biometric] ⚠️  OUT punch but no check-in for: ${employee.employeeId}`);
    return null;
  }

  if (!isBreakShift && attendance.checkOut) {
    console.log(`[Biometric] ⏭️  ${employee.employeeId} already checked out — skip`);
    return attendance;
  }

  const currentPunch = {
    punchType: "OUT" as const,
    time: punchTime,
    method: "Biometric",
    note: `Device: ${deviceSN}`,
  };

  const allPunches = [...(attendance.punches || []), currentPunch];

  let totalWorkMinutes = 0;
  let totalBreakMinutes = 0;
  for (let i = 0; i < allPunches.length; i++) {
    const p = allPunches[i];
    if (p.punchType === "IN") {
      const next = allPunches[i + 1];
      if (next?.punchType === "OUT") {
        totalWorkMinutes += (next.time.getTime() - p.time.getTime()) / 60000;
      }
    } else if (p.punchType === "OUT") {
      const next = allPunches[i + 1];
      if (next?.punchType === "IN") {
        totalBreakMinutes += (next.time.getTime() - p.time.getTime()) / 60000;
      }
    }
  }

  const totalHours = parseFloat((totalWorkMinutes / 60).toFixed(2));
  const breakDuration = Math.round(totalBreakMinutes);

  let isFinalCheckout = !isBreakShift;
  if (isBreakShift && shift?.slots) {
    const completedIN = allPunches.filter((p: any) => p.punchType === "IN").length;
    if (completedIN >= shift.slots.length) isFinalCheckout = true;
  }

  let standardHours = 8;
  if (shift?.startTime && shift?.endTime) {
    const [sh, sm] = shift.startTime.split(":").map(Number);
    const [eh, em] = shift.endTime.split(":").map(Number);
    const shiftBreak = shift.breakDurationMinutes || 0;
    let totalMins = (eh * 60 + em) - (sh * 60 + sm);
    if (totalMins < 0) totalMins += 24 * 60;
    standardHours = Math.max(0, totalMins - shiftBreak) / 60;
  }

  const overtimeHours = totalHours > standardHours ? totalHours - standardHours : 0;
  let status = attendance.status;
  if (isFinalCheckout) {
    if (totalHours === 0) status = "Absent";
    else if (totalHours < standardHours / 2) status = "Half-Day";
  }

  const updateData: any = {
    punches: allPunches,
    totalHours,
    breakDuration,
    overtimeHours,
    status,
  };

  if (isFinalCheckout) {
    updateData.checkOut = punchTime;
    updateData.checkOutMethod = "Biometric";
    updateData.checkOutDevice = deviceSN;
    if (deviceLocation) {
      updateData.checkOutLocation = deviceLocation;   // ← branch location
    }

    if (shift?.endTime) {
      const timezoneOffsetMinutes = getDeviceTimezoneOffsetMinutes();
      const dayStart = getDayStartForOffset(punchTime, timezoneOffsetMinutes);
      const [eh, em] = shift.endTime.split(":").map(Number);
      const shiftEnd = getDateTimeForOffset(dayStart, eh, em);
      if (punchTime < shiftEnd) {
        updateData.isEarlyLeave = true;
        updateData.earlyLeaveMinutes = Math.floor(
          (shiftEnd.getTime() - punchTime.getTime()) / 60000
        );
      }
    }
  }

  return await Attendance.findByIdAndUpdate(attendance._id, updateData, { new: true });
}
