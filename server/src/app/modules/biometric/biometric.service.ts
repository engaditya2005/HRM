import Employee from "../employee/employee.model";
import BiometricPunchLog from "./biometric.model";
import BiometricDevice from "./biometric.device.model";
import Attendance from "../attendence/attendance.model";
import Shift from "../shift/shift.model";
import Roster from "../roster/roster.model";
import Branch from "../branch/branch.model";
import Tenant from "../tenant/tenant.model";
import Leave from "../leave/leave.model";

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
    isOfferAccepted: true,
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

  // ── Biometric Attendance Guard ────────────────────────────────────────────
  if ((employee as any).biometricAttendanceEnabled === false) {
    const errMsg = `Biometric attendance is disabled for employee "${employee.employeeId}"`;
    await BiometricPunchLog.findByIdAndUpdate(punchLog._id, {
      processingStatus: "BLOCKED",
      blockReason: "biometric_disabled",
      processingError: errMsg,
    });
    console.log(`[Biometric] 🚫 ${errMsg}`);
    return { skipped: true, reason: "biometric_disabled", enrollNo };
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
      // workShift stored as shift name (string)
      shift = await Shift.findOne({
        company: employeeRecord.company,
        name: employeeRecord.workShift,
        isDeleted: false,
      }).lean();
    } else if (
      typeof employeeRecord.workShift === "object" &&
      employeeRecord.workShift !== null
    ) {
      // workShift is either an ObjectId reference or an already-populated object
      const wsId = (employeeRecord.workShift as any)?._id || employeeRecord.workShift;
      if (wsId) {
        shift = await Shift.findById(wsId).lean();
      }
    }
  }

  const isFlexiShift = !shift;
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

  // ── 7. Process punch using sequential count logic ─────────────────────────
  //
  //  LOGIC:
  //   Punch 1 = Check-In
  //   Punch 2 = Break-In  (employee goes on break)
  //   Punch 3 = Break-Out (employee comes back = re-check-in)
  //   Punch 4 = Break-In  (another break)
  //   Punch 5 = Break-Out (comes back)
  //   ...and so on.
  //
  //  First punch = Check-In, Last punch = Check-Out.
  //  Middle punches are paired as breaks.
  //  Unpaired middle punch = ignored in break calculation.
  //
  //  Check-Out is determined when:
  //   - Punch comes AFTER shift end time, OR
  //   - MCO cron handles it later
  //
  try {
    const result = isFlexiShift
      ? await handleFlexiPunch(
          employeeRecord, attendance, punchTime, today, deviceSN, deviceLocation
        )
      : await handleSequentialPunch(
          employeeRecord, shift, isBreakShift, attendance,
          punchTime, today, deviceSN, deviceLocation
        );

    if (!result) {
      await BiometricPunchLog.findByIdAndUpdate(punchLog._id, {
        processingStatus: "BLOCKED",
        blockReason: "punch_ignored",
        processingError: `Punch could not be processed for employee "${employeeRecord.employeeId}"`,
      });
      return { skipped: true, reason: "punch_ignored", enrollNo };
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
//  SEQUENTIAL PUNCH HANDLER
//  Punch 1 = Check-In
//  Even punches (2,4,6...) = Break-In (going on break)
//  Odd punches (3,5,7...) = Break-Out (coming back)
//  Last punch = Check-Out (if after shift end)
// ─────────────────────────────────────────────────────────────────────────────
async function handleSequentialPunch(
  employee: any,
  shift: any,
  isBreakShift: boolean,
  attendance: any,
  punchTime: Date,
  today: Date,
  deviceSN: string,
  deviceLocation?: { latitude: number; longitude: number; address: string }
) {
  const timezoneOffsetMinutes = getDeviceTimezoneOffsetMinutes();
  const allowedBreakMinutes: number = shift?.breakDurationMinutes ?? 0;

  // ── PUNCH 1: No attendance record yet → Check-In ────────────────────────
  if (!attendance || !attendance.checkIn) {
    // Late check
    let isLate = false;
    let lateMinutes = 0;
    if (shift?.startTime) {
      const [h, m] = shift.startTime.split(":").map(Number);
      const gracePeriod = shift.gracePeriodMinutes || 0;
      const shiftStart = getDateTimeForOffset(today, h, m + gracePeriod);
      isLate = punchTime > shiftStart;
      lateMinutes = isLate
        ? Math.floor((punchTime.getTime() - shiftStart.getTime()) / 60000)
        : 0;
    }

    console.log(`[Biometric] ✅ Punch #1 → CHECK-IN for ${employee.employeeId}`);

    // Check if employee has an approved half-day leave today
    const utcToday = new Date(today.getTime() + timezoneOffsetMinutes * 60 * 1000);
    const hasHalfDayLeave = await Leave.findOne({
      employee: employee._id,
      status: "Approved",
      isHalfDay: true,
      startDate: { $lte: utcToday },
      endDate: { $gte: utcToday },
    }).select("_id").lean();

    const punchObj = { punchType: "IN" as const, time: punchTime, method: "Biometric", note: `Device: ${deviceSN}` };

    if (attendance) {
      return await Attendance.findByIdAndUpdate(
        attendance._id,
        {
          $set: {
            checkIn: punchTime,
            checkInMethod: "Biometric",
            checkInDevice: deviceSN,
            checkInLocation: deviceLocation,
            status: hasHalfDayLeave ? "On-Leave" : (isLate ? "Late" : "Present"),
            isLate,
            lateMinutes,
            employeeName: `${employee.firstName} ${employee.lastName}`,
            employeeCode: employee.employeeId,
            notes: hasHalfDayLeave ? attendance.notes : "",
            punches: [punchObj],
          },
        },
        { new: true }
      );
    }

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
      checkInLocation: deviceLocation,
      punches: [punchObj],
      breaks: [],
      totalBreakUsed: 0,
      shiftBreakAllowance: allowedBreakMinutes,
      status: hasHalfDayLeave ? "On-Leave" : (isLate ? "Late" : "Present"),
      isLate,
      lateMinutes,
      createdBy: employee._id,
      notes: hasHalfDayLeave ? (attendance?.notes || "") : "",
    });
  }

  // ── Already checked in → determine punch meaning by count ───────────────
  const existingPunchCount = (attendance.punches || []).length;
  const punchNumber = existingPunchCount + 1; // This will be the Nth punch

  // Check if this punch is AFTER shift end → it's a Check-Out
  let isAfterShiftEnd = false;
  if (shift?.endTime) {
    const [eh, em] = shift.endTime.split(":").map(Number);
    const shiftEnd = getDateTimeForOffset(
      getDayStartForOffset(punchTime, timezoneOffsetMinutes),
      eh, em
    );
    isAfterShiftEnd = punchTime >= shiftEnd;
  }

  // Already checked out → skip
  if (attendance.checkOut) {
    console.log(`[Biometric] ⏭️  ${employee.employeeId} already checked out — skip`);
    return attendance;
  }

  // ── Check if employee has a half-day leave today → treat next punch as checkout ──
  const utcToday = new Date(today.getTime() + timezoneOffsetMinutes * 60 * 1000);
  const halfDayLeave = await Leave.findOne({
    employee: employee._id,
    status: "Approved",
    isHalfDay: true,
    startDate: { $lte: utcToday },
    endDate: { $gte: utcToday },
  }).select("_id").lean();

  if (halfDayLeave) {
    // Employee has half-day leave → this punch is their checkout
    console.log(`[Biometric] ✅ Half-day leave detected for ${employee.employeeId} → treating punch as CHECK-OUT`);
    const punches = [
      ...(attendance.punches || []),
      { punchType: "OUT", time: punchTime, method: "Biometric", note: `Device: ${deviceSN} (Half-Day Leave Checkout)` }
    ];
    const updateData: any = { punches };
    return await finalizeCheckout(attendance, employee, shift, punchTime, deviceSN, deviceLocation, updateData, timezoneOffsetMinutes);
  }

  // ── Ignore punch if late checkout window has fully expired ───────────────
  // If shift end + lateCheckOutAllowed has passed, do not store this punch at all.
  if (shift?.endTime) {
    const [eh, em] = shift.endTime.split(":").map(Number);
    const lateCheckoutAllowed = shift.lateCheckOutAllowed || 0;
    const shiftEndWithGrace = getDateTimeForOffset(
      getDayStartForOffset(punchTime, timezoneOffsetMinutes),
      eh, em + lateCheckoutAllowed
    );
    if (punchTime > shiftEndWithGrace) {
      console.log(`[Biometric] 🚫 Punch ignored for ${employee.employeeId} — shift window (including ${lateCheckoutAllowed} min grace) has fully expired.`);
      return null;
    }
  }

  // ── Break Shift Branch: Store punches only, leave breaks array empty ──
  if (isBreakShift) {
    const punches = [...(attendance.punches || [])];
    const lastPunch = punches[punches.length - 1];

    // Determine the next punch type
    const nextPunchType = (lastPunch?.punchType === "IN") ? "OUT" : "IN";

    // Determine if this is the final checkout punch
    let isCheckoutPunch = false;
    if (nextPunchType === "OUT") {
      const completedSlots = punches.filter(p => p.punchType === "IN").length;
      if (shift?.slots && completedSlots >= shift.slots.length) {
        isCheckoutPunch = true;
      } else if (isAfterShiftEnd) {
        isCheckoutPunch = true;
      }
    }

    const currentPunch = {
      punchType: nextPunchType,
      time: punchTime,
      method: "Biometric",
      note: `Device: ${deviceSN}${isCheckoutPunch ? " (Final Checkout)" : ""}`
    };

    const allPunches = [...punches, currentPunch];

    // Calculate work/break durations chronologically from punches
    let totalWorkMinutes = 0;
    let totalBreakMinutes = 0;

    for (let i = 0; i < allPunches.length; i++) {
      const p = allPunches[i];
      if (p.punchType === 'IN') {
        const nextP = allPunches[i + 1];
        if (nextP && nextP.punchType === 'OUT') {
          totalWorkMinutes += (nextP.time.getTime() - p.time.getTime()) / 60000;
        }
      } else if (p.punchType === 'OUT') {
        const nextP = allPunches[i + 1];
        if (nextP && nextP.punchType === 'IN') {
          totalBreakMinutes += (nextP.time.getTime() - p.time.getTime()) / 60000;
        }
      }
    }

    const totalHours = parseFloat((totalWorkMinutes / 60).toFixed(2));
    const breakDuration = Math.round(totalBreakMinutes);

    // Calculate shiftBreakAllowance as the gap between consecutive slot timings
    let allowedBreakMinutes = 0;
    if (shift?.slots && shift.slots.length > 1) {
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
    };

    if (isCheckoutPunch) {
      updateData.checkOut = punchTime;
      let status = attendance.status;
      if (totalHours === 0) {
        status = "Absent";
      } else if (status === "Late" || status === "Half-Day") {
        // preserve existing status
      } else {
        status = "Present";
      }
      updateData.status = status;
    }

    console.log(`[Biometric] ✅ Break Shift Punch #${allPunches.length} (${nextPunchType}) for ${employee.employeeId}. isCheckout=${isCheckoutPunch}`);
    return await Attendance.findByIdAndUpdate(attendance._id, updateData, { new: true });
  }

  const breaks = [...(attendance.breaks || [])];
  const activeBreak = breaks.find((b: any) => b.breakIn && !b.breakOut);

  // ── If currently on a break (breakIn exists, breakOut missing) → Break-Out ──
  if (activeBreak) {
    // Close the active break
    const breakIndex = breaks.indexOf(activeBreak);

    // Check if this punch is at checkout time (after shift end or within early checkout window)
    let isCheckoutPunch = false;
    if (!isBreakShift) {
      isCheckoutPunch = isAfterShiftEnd;
      if (!isCheckoutPunch && shift?.startTime && shift?.endTime) {
        const [sh, sm] = shift.startTime.split(":").map(Number);
        const [eh, em] = shift.endTime.split(":").map(Number);
        let shiftDurationMinutes = (eh * 60 + em) - (sh * 60 + sm);
        if (shiftDurationMinutes < 0) shiftDurationMinutes += 24 * 60;

        // Early checkout buffer is 10% of total shift duration, capped at 60 minutes
        const earlyCheckoutBufferMinutes = Math.min(60, Math.floor(shiftDurationMinutes * 0.1));

        const shiftEnd = getDateTimeForOffset(
          getDayStartForOffset(punchTime, timezoneOffsetMinutes),
          eh, em
        );
        const earlyCheckoutStart = new Date(shiftEnd.getTime() - earlyCheckoutBufferMinutes * 60 * 1000);
        isCheckoutPunch = punchTime >= earlyCheckoutStart;
      }
    }

    let sessionDuration = 0;
    if (isCheckoutPunch) {
      // Employee was on break but forgot to break-out, and is now punching to checkout.
      // Auto-cap the break duration to the shift's allowed break minutes.
      sessionDuration = allowedBreakMinutes;
      activeBreak.breakOut = new Date(new Date(activeBreak.breakIn).getTime() + allowedBreakMinutes * 60 * 1000);
      console.log(`[Biometric] ⚠️  Employee ${employee.employeeId} forgot to BREAK-OUT. Auto-capping break to ${allowedBreakMinutes} mins and finalizing CHECK-OUT.`);
    } else {
      sessionDuration = Math.round(
        (punchTime.getTime() - new Date(activeBreak.breakIn).getTime()) / 60000
      );
      activeBreak.breakOut = punchTime;
    }

    activeBreak.duration = sessionDuration;
    const newTotalBreakUsed = breaks.reduce((sum: number, b: any) => sum + (b.duration || 0), 0);

    console.log(`[Biometric] ✅ Punch #${punchNumber} → ${isCheckoutPunch ? "AUTO-CHECKOUT (forgot Break-Out)" : "BREAK-OUT (re-check-in)"} for ${employee.employeeId} [${sessionDuration} min break]`);

    // Add punch record
    const punches = [
      ...(attendance.punches || []),
      { punchType: isCheckoutPunch ? "OUT" : "IN", time: punchTime, method: "Biometric", note: `Device: ${deviceSN}${isCheckoutPunch ? " (Auto-Checkout: forgot Break-Out)" : ""}` }
    ];

    const updateData: any = {
      breaks,
      totalBreakUsed: newTotalBreakUsed,
      shiftBreakAllowance: allowedBreakMinutes,
      punches,
    };

    // If this is a checkout punch, also mark as checkout
    if (isCheckoutPunch) {
      return await finalizeCheckout(attendance, employee, shift, punchTime, deviceSN, deviceLocation, updateData, timezoneOffsetMinutes);
    }

    return await Attendance.findByIdAndUpdate(attendance._id, updateData, { new: true });
  }

  // ── Not on a break → either start a new break OR check-out ──────────────

  // If after shift end → Check-Out
  if (isAfterShiftEnd) {
    console.log(`[Biometric] ✅ Punch #${punchNumber} → CHECK-OUT for ${employee.employeeId} (after shift end)`);

    const punches = [
      ...(attendance.punches || []),
      { punchType: "OUT", time: punchTime, method: "Biometric", note: `Device: ${deviceSN}` }
    ];

    const updateData: any = {
      punches,
      breaks,
      totalBreakUsed: breaks.reduce((sum: number, b: any) => sum + (b.duration || 0), 0),
      shiftBreakAllowance: allowedBreakMinutes,
    };

    return await finalizeCheckout(attendance, employee, shift, punchTime, deviceSN, deviceLocation, updateData, timezoneOffsetMinutes);
  }

  // Not after shift end → Break-In (employee going on break)
  breaks.push({
    breakIn: punchTime,
    breakOut: null,
    duration: 0,
  });

  console.log(`[Biometric] ✅ Punch #${punchNumber} → BREAK-IN for ${employee.employeeId}`);

  const punches = [
    ...(attendance.punches || []),
    { punchType: "OUT", time: punchTime, method: "Biometric", note: `Device: ${deviceSN}` }
  ];

  return await Attendance.findByIdAndUpdate(
    attendance._id,
    {
      breaks,
      shiftBreakAllowance: allowedBreakMinutes,
      punches,
    },
    { new: true }
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  FINALIZE CHECKOUT — Calculate working hours, status, etc.
// ─────────────────────────────────────────────────────────────────────────────
async function finalizeCheckout(
  attendance: any,
  employee: any,
  shift: any,
  punchTime: Date,
  deviceSN: string,
  deviceLocation: any,
  updateData: any,
  timezoneOffsetMinutes: number
) {
  const dayStart = getDayStartForOffset(punchTime, timezoneOffsetMinutes);
  const breaks = updateData.breaks || attendance.breaks || [];
  const totalBreakUsed = breaks.reduce((sum: number, b: any) => sum + (b.duration || 0), 0);
  const allowedBreakMinutes: number = shift?.breakDurationMinutes ?? 0;
  const extraBreakMinutes = Math.max(0, totalBreakUsed - allowedBreakMinutes);

  // Calculate working hours (check-in to check-out minus breaks)
  const checkInTime = new Date(attendance.checkIn).getTime();
  const rawWorkMs = punchTime.getTime() - checkInTime;
  const rawWorkMinutes = rawWorkMs / 60000;
  const effectiveWorkMinutes = rawWorkMinutes - totalBreakUsed;
  const totalHours = parseFloat((effectiveWorkMinutes / 60).toFixed(2));

  // Standard hours from shift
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

  // Check if employee has an approved half-day leave today
  const utcToday = new Date(dayStart.getTime() + timezoneOffsetMinutes * 60 * 1000);
  const hasHalfDayLeave = await Leave.findOne({
    employee: employee._id,
    status: "Approved",
    isHalfDay: true,
    startDate: { $lte: utcToday },
    endDate: { $gte: utcToday },
  }).select("_id").lean();

  let status = attendance.status;
  if (hasHalfDayLeave) {
    status = "On-Leave";
  } else if (totalHours === 0) {
    status = "Absent";
  } else if (totalHours < standardHours / 2) {
    status = "Half-Day";
  }

  // Early leave check
  let isEarlyLeave = false;
  let earlyLeaveMinutes = 0;
  if (shift?.endTime) {
    const [eh, em] = shift.endTime.split(":").map(Number);
    const shiftEnd = getDateTimeForOffset(dayStart, eh, em);
    if (punchTime < shiftEnd) {
      isEarlyLeave = true;
      earlyLeaveMinutes = Math.floor((shiftEnd.getTime() - punchTime.getTime()) / 60000);
    }
  }

  // Drop any unpaired break (odd middle punch → ignore)
  const cleanedBreaks = breaks.filter((b: any) => b.breakIn && b.breakOut);
  const ignoredBreaks = breaks.filter((b: any) => b.breakIn && !b.breakOut);
  if (ignoredBreaks.length > 0) {
    console.log(`[Biometric] ⚠️  Ignoring ${ignoredBreaks.length} unpaired break(s) for ${employee.employeeId}`);
  }

  return await Attendance.findByIdAndUpdate(
    attendance._id,
    {
      ...updateData,
      breaks: cleanedBreaks,
      checkOut: punchTime,
      checkOutMethod: "Biometric",
      checkOutDevice: deviceSN,
      checkOutLocation: deviceLocation,
      totalHours: Math.max(0, totalHours),
      totalBreakUsed,
      shiftBreakAllowance: allowedBreakMinutes,
      breakDuration: totalBreakUsed,
      overtimeHours,
      status,
      isEarlyLeave,
      earlyLeaveMinutes,
    },
    { new: true }
  );
}

// ─────────────────────────────────────────────────────────────────────────────
//  FLEXIBLE SHIFT PUNCH HANDLER
//  Punch 1 = Check-In (Status = Present)
//  Punch 2+ = Check-Out (Overwrites checkOut, Status = Present)
// ─────────────────────────────────────────────────────────────────────────────
async function handleFlexiPunch(
  employee: any,
  attendance: any,
  punchTime: Date,
  today: Date,
  deviceSN: string,
  deviceLocation?: { latitude: number; longitude: number; address: string }
) {
  // Check if employee has an approved half-day leave today
  const timezoneOffsetMinutes = getDeviceTimezoneOffsetMinutes();
  const utcToday = new Date(today.getTime() + timezoneOffsetMinutes * 60 * 1000);
  const hasHalfDayLeave = await Leave.findOne({
    employee: employee._id,
    status: "Approved",
    isHalfDay: true,
    startDate: { $lte: utcToday },
    endDate: { $gte: utcToday },
  }).select("_id").lean();

  const punchObj = { punchType: "IN" as const, time: punchTime, method: "Biometric", note: `Device: ${deviceSN}` };

  if (!attendance || !attendance.checkIn) {
    console.log(`[Biometric] ✅ Flexi Punch #1 → CHECK-IN for ${employee.employeeId}`);

    if (attendance) {
      return await Attendance.findByIdAndUpdate(
        attendance._id,
        {
          $set: {
            checkIn: punchTime,
            checkInMethod: "Biometric",
            checkInDevice: deviceSN,
            checkInLocation: deviceLocation,
            status: hasHalfDayLeave ? "On-Leave" : "Present",
            isLate: false,
            lateMinutes: 0,
            employeeName: `${employee.firstName} ${employee.lastName}`,
            employeeCode: employee.employeeId,
            notes: hasHalfDayLeave ? attendance.notes : "",
            punches: [punchObj],
          },
        },
        { new: true }
      );
    }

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
      checkInLocation: deviceLocation,
      punches: [punchObj],
      breaks: [],
      totalBreakUsed: 0,
      shiftBreakAllowance: 0,
      status: hasHalfDayLeave ? "On-Leave" : "Present",
      isLate: false,
      lateMinutes: 0,
      createdBy: employee._id,
      notes: hasHalfDayLeave ? (attendance?.notes || "") : "",
    });
  }

  console.log(`[Biometric] ✅ Flexi Punch → CHECK-OUT Update for ${employee.employeeId}`);

  const punches = [
    ...(attendance.punches || []),
    { punchType: "OUT", time: punchTime, method: "Biometric", note: `Device: ${deviceSN}` }
  ];

  // Calculate total hours based on check-in and this latest punch
  const totalWorkMinutes = (punchTime.getTime() - new Date(attendance.checkIn).getTime()) / 60000;
  const totalHours = parseFloat((totalWorkMinutes / 60).toFixed(2));

  return await Attendance.findByIdAndUpdate(
    attendance._id,
    {
      checkOut: punchTime,
      checkOutMethod: "Biometric",
      checkOutDevice: deviceSN,
      checkOutLocation: deviceLocation,
      punches,
      status: hasHalfDayLeave ? "On-Leave" : "Present",
      totalHours,
    },
    { new: true }
  );
}
