import { Request, Response } from "express";
import { processBiometricPunch } from "./biometric.service";
import BiometricPunchLog from "./biometric.model";
import BiometricDevice from "./biometric.device.model";
import Employee from "../employee/employee.model";
import { USER_ROLES } from "../../../shared/constants/roles.constant";
import { Types } from "mongoose";
import { BiometricCommandService } from "./biometric.command.service";
import BiometricInboundEvent from "./biometric.inbound-event.model";
import { formatDateTimeInTimeZone } from "../../utils/timezone";

/**
 * ============================================================
 *  BiometricController
 * ============================================================
 *  Handles all incoming HTTP requests from the eSSL machine
 *  and admin API calls related to biometric attendance.
 * ============================================================
 */
export class BiometricController {
  private static readonly BIOMETRIC_TIMEZONE = "Asia/Kolkata";
  private static hasRebooted = false;

  /* ─────────────────────────────────────────────────────────
   *  1. GET /iclock/cdata
   *     Machine heartbeat / initial handshake
   *     eSSL machine calls this first to confirm server is alive
   *     and to sync its clock.
   * ───────────────────────────────────────────────────────── */
  static handshake = async (req: Request, res: Response): Promise<void> => {
    const sn = (req.query.SN as string) || "UNKNOWN";
    console.log("✅ DEVICE CONNECTED:", sn);
    console.log("🌍 DEVICE IP:", req.ip);
    console.log("📡 URL:", req.originalUrl);
    const table = (req.query.table as string) || "";
    const guard = BiometricController.validateMachineRequest(req);
    if (!guard.ok) {
      await BiometricController.logInboundEvent({
        req,
        eventType: "HANDSHAKE",
        deviceSN: sn,
        table,
        status: "FORBIDDEN",
        note: guard.reason || "forbidden",
      });
      res.status(403).set("Content-Type", "text/plain").send("FORBIDDEN");
      return;
    }
    console.log("🔥 HANDSHAKE HIT");
    console.log("📡 URL:", req.originalUrl);
    console.log("📦 QUERY:", req.query);
    console.log("🌍 IP:", req.ip);

    console.log(`[eSSL] 🤝 Handshake from device SN: ${sn}, table: ${table}`);

    res.set("Content-Type", "text/plain");

    // Always send time to device in IST
    const timeStr = formatDateTimeInTimeZone(
      new Date(),
      BiometricController.BIOMETRIC_TIMEZONE
    );

    console.log("🤝 HANDSHAKE RECEIVED");
    console.log("🕒 Sending Time:", timeStr);
    console.log("📡 URL:", req.originalUrl);
    // console.log("📤 RESPONSE TO DEVICE:\n", [
    //   `GET OPTION FROM: ${sn}`,
    //   `DateTime=${timeStr}`
    // ].join("\n"));
    console.log(`📤 Handshake response sent to ${sn}`);

    await BiometricController.logInboundEvent({
      req,
      eventType: "HANDSHAKE",
      deviceSN: sn,
      table,
      status: "OK",
      note: "handshake accepted",
    });

    // eSSL ADMS protocol response format
    res.send(
      [
        `GET OPTION FROM: ${sn}`,
        `ATTLOGStamp=9999999999`,
        `OPERLOGStamp=9999999999`,
        `ATTPHOTOStamp=9999999999`,
        `ErrorDelay=30`,
        `Delay=10`,
        `TransTimes=00:00;14:05`,
        `TransInterval=1`,
        `TransFlag=TransData AttLog OpLog`,
        `TimeZone=+05:30`,
        `Realtime=1`,
        `Encrypt=None`,
        `ServerVer=2.4.1 2015-04-14`,
        `DateTime=${timeStr}`,
        ``,
      ].join("\n")
    );
  };

  /* ─────────────────────────────────────────────────────────
   *  2. POST /iclock/cdata?SN=XXX&table=ATTLOG
   *     Receive punch data from machine
   *     Machine sends this when an employee puts finger on sensor
   *
   *  Raw body format (tab-separated, one punch per line):
   *    EnrollNo \t DateTime          \t State \t VerifyMethod
   *    101      \t 2026-05-02 09:15  \t 0     \t 1
   *
   *  State: 0 = Check-In, 1 = Check-Out
   *  VerifyMethod: 1 = Fingerprint, 3 = Card, 15 = Face
   * ───────────────────────────────────────────────────────── */
  static receivePunch = async (req: Request, res: Response): Promise<void> => {
    const sn = (req.query.SN as string) || "UNKNOWN";
    const table = (req.query.table as string) || "";
    const deviceTimezoneOffsetMinutes =
      BiometricController.resolveTimezoneOffsetMinutesFromRequest(req);
    const rawBody: string =
      typeof req.body === "string" ? req.body : req.body?.toString?.() || "";

    const guard = BiometricController.validateMachineRequest(req);
    if (!guard.ok) {
      await BiometricController.logInboundEvent({
        req,
        eventType: "PUNCH",
        deviceSN: sn,
        table,
        status: "FORBIDDEN",
        rawBody,
        note: guard.reason || "forbidden",
      });
      res.status(403).set("Content-Type", "text/plain").send("FORBIDDEN");
      return;
    }

    res.set("Content-Type", "text/plain");

    // Only process attendance log data
    if (table !== "ATTLOG") {
      console.log(`[eSSL] ℹ️  Non-ATTLOG table received from ${sn}: "${table}"`);
      console.log(`[eSSL] 🕒 Device info/time from ${table}:\n${rawBody.trim()}`);
      await BiometricController.logInboundEvent({
        req,
        eventType: "PUNCH",
        deviceSN: sn,
        table,
        status: "OK",
        rawBody,
        parsedLinesCount: 0,
        note: "non_attlog_payload",
      });
      res.send("OK");
      return;
    }

    if (!rawBody.trim()) {
      console.warn(`[eSSL] ⚠️  Empty body from device ${sn}`);
      res.send("OK");
      return;
    }

    console.log(`[eSSL] 📥 Punch data from ${sn}:\n${rawBody}`);

    // Split into individual punch lines
    const lines = rawBody
      .split("\n")
      .map((l: string) => l.trim())
      .filter(Boolean);

    const results: any[] = [];

    for (const line of lines) {
      try {
        // Parse tab-separated fields
        const parts = line.split("\t");

        if (parts.length < 4) {
          console.warn(`[eSSL] ⚠️  Malformed line (not enough fields): "${line}"`);
          results.push({ line, skipped: true, reason: "malformed_line" });
          continue;
        }

        const enrollNo = parts[0].trim();
        const dateTimeStr = parts[1].trim(); // "2026-05-02 09:15:30"
        const state = parseInt(parts[2].trim(), 10); // 0 = IN, 1 = OUT
        const verifyMethod = parseInt(parts[3].trim(), 10); // 1 = Fingerprint

        // Validate enrollNo
        if (!enrollNo) {
          results.push({ line, skipped: true, reason: "empty_enroll_no" });
          continue;
        }

        const punchTime = BiometricController.parseDeviceDateTime(
          dateTimeStr,
          deviceTimezoneOffsetMinutes
        );
        if (isNaN(punchTime.getTime())) {
          console.warn(`[eSSL] ⚠️  Invalid datetime "${dateTimeStr}" in line: "${line}"`);
          results.push({ line, skipped: true, reason: "invalid_datetime" });
          continue;
        }

        // Process this punch (find employee + update attendance)
        const result = await processBiometricPunch(
          sn,
          enrollNo,
          punchTime,
          state,
          verifyMethod,
          line
        );

        results.push(result);
        console.log(
          `[eSSL] ✅ Punch processed: enrollNo=${enrollNo}, state=${state === 0 ? "IN" : "OUT"}, time=${dateTimeStr}`
        );
      } catch (err: any) {
        console.error(`[eSSL] ❌ Error processing line "${line}":`, err.message);
        results.push({ line, error: err.message });
      }
    }

    console.log(
      `[eSSL] 📊 Summary: ${results.filter((r) => r.success).length} success, ` +
      `${results.filter((r) => r.skipped).length} skipped, ` +
      `${results.filter((r) => r.error).length} errors — from ${sn}`
    );

    await BiometricController.logInboundEvent({
      req,
      eventType: "PUNCH",
      deviceSN: sn,
      table,
      status: "OK",
      rawBody,
      parsedLinesCount: lines.length,
      note: `success=${results.filter((r) => r.success).length},skipped=${results.filter((r) => r.skipped).length},errors=${results.filter((r) => r.error).length}`,
    });

    // eSSL machine MUST receive "OK" otherwise it will retry
    res.send("OK");
  };

  /* ─────────────────────────────────────────────────────────
   *  3. GET /iclock/getrequest
   *     Some eSSL firmware versions poll this for commands
   * ───────────────────────────────────────────────────────── */
  static getRequest = async (req: Request, res: Response): Promise<void> => {
    const sn = (req.query.SN as string) || "UNKNOWN";
    const guard = BiometricController.validateMachineRequest(req);
    if (!guard.ok) {
      await BiometricController.logInboundEvent({
        req,
        eventType: "GET_REQUEST",
        deviceSN: sn,
        table: (req.query.table as string) || "",
        status: "FORBIDDEN",
        note: guard.reason || "forbidden",
      });
      res.status(403).set("Content-Type", "text/plain").send("FORBIDDEN");
      return;
    }

    res.set("Content-Type", "text/plain");

    if (!BiometricController.hasRebooted) {
      console.log(`🔄 Sending REBOOT command to eSSL K30 Pro device ${sn} to force time sync!`);
      BiometricController.hasRebooted = true;
      res.send("C:999:CONTROL REBOOT");
      return;
    }

    // Keep command dispatch disabled by default.
    if (process.env.BIOMETRIC_COMMANDS_ENABLED !== "true") {
      res.send("OK");
      return;
    }

    const command = await BiometricCommandService.getNextQueuedCommand(sn);
    if (!command) {
      await BiometricController.logInboundEvent({
        req,
        eventType: "GET_REQUEST",
        deviceSN: sn,
        table: (req.query.table as string) || "",
        status: "OK",
        note: "no_pending_command",
      });
      res.send("OK");
      return;
    }

    await BiometricController.logInboundEvent({
      req,
      eventType: "GET_REQUEST",
      deviceSN: sn,
      table: (req.query.table as string) || "",
      status: "OK",
      rawBody: command.commandText,
      note: "command_dispatched",
    });

    res.send(command.commandText);
  };

  /* ─────────────────────────────────────────────────────────
   *  4. POST /iclock/devicecmd
   *     Machine sends command acknowledgment here
   * ───────────────────────────────────────────────────────── */
  static deviceCmd = async (req: Request, res: Response): Promise<void> => {
    const sn = (req.query.SN as string) || "UNKNOWN";
    const rawBody: string =
      typeof req.body === "string" ? req.body : req.body?.toString?.() || "";
    const guard = BiometricController.validateMachineRequest(req);
    if (!guard.ok) {
      await BiometricController.logInboundEvent({
        req,
        eventType: "DEVICE_CMD",
        deviceSN: sn,
        table: (req.query.table as string) || "",
        status: "FORBIDDEN",
        rawBody,
        note: guard.reason || "forbidden",
      });
      res.status(403).set("Content-Type", "text/plain").send("FORBIDDEN");
      return;
    }

    if (process.env.BIOMETRIC_COMMANDS_ENABLED === "true") {
      await BiometricCommandService.acknowledgeLatestSent(sn, rawBody);
    }
    await BiometricController.logInboundEvent({
      req,
      eventType: "DEVICE_CMD",
      deviceSN: sn,
      table: (req.query.table as string) || "",
      status: "OK",
      rawBody,
      note: "device_ack_received",
    });
    res.set("Content-Type", "text/plain");
    res.send("OK");
  };

  /* ─────────────────────────────────────────────────────────
   *  5. GET /iclock/punch-logs
   *     Admin: View all raw punch logs (for debugging)
   *     Query params: deviceSN, enrollNo, processed, page, limit
   * ───────────────────────────────────────────────────────── */
  static getInboundEvents = async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        deviceSN,
        eventType,
        table,
        status,
        page = "1",
        limit = "50",
      } = req.query;

      const filter: any = {};
      if (deviceSN) filter.deviceSN = String(deviceSN).toUpperCase();
      if (eventType) filter.eventType = eventType;
      if (table) filter.table = table;
      if (status) filter.status = status;

      const pageNum = Math.max(1, parseInt(page as string, 10));
      const limitNum = Math.min(200, parseInt(limit as string, 10));

      const [events, total] = await Promise.all([
        BiometricInboundEvent.find(filter)
          .sort({ createdAt: -1 })
          .limit(limitNum)
          .skip((pageNum - 1) * limitNum)
          .lean(),
        BiometricInboundEvent.countDocuments(filter),
      ]);

      res.json({
        success: true,
        data: {
          events,
          total,
          page: pageNum,
          totalPages: Math.ceil(total / limitNum),
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  };

  static getPunchLogs = async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        deviceSN,
        enrollNo,
        processed,
        processingStatus,
        page = "1",
        limit = "50",
      } = req.query;

      const filter: any = {};
      if (deviceSN) filter.deviceSN = deviceSN;
      if (enrollNo) filter.enrollNo = enrollNo;
      if (processed !== undefined) {
        filter.processed = processed === "true";
      }
      if (processingStatus) {
        filter.processingStatus = processingStatus;
      }

      const pageNum = Math.max(1, parseInt(page as string, 10));
      const limitNum = Math.min(200, parseInt(limit as string, 10));

      const [logs, total] = await Promise.all([
        BiometricPunchLog.find(filter)
          .sort({ punchTime: -1 })
          .limit(limitNum)
          .skip((pageNum - 1) * limitNum)
          .lean(),
        BiometricPunchLog.countDocuments(filter),
      ]);

      res.json({
        success: true,
        data: {
          logs,
          total,
          page: pageNum,
          totalPages: Math.ceil(total / limitNum),
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  };

  /* ─────────────────────────────────────────────────────────
   *  6. GET /iclock/unlinked-punches
   *     Admin: Show punches where employee not found (biometricId mismatch)
   *     Useful to identify which enroll numbers are not linked yet
   * ───────────────────────────────────────────────────────── */
  static getUnlinkedPunches = async (_req: Request, res: Response): Promise<void> => {
    try {
      // Find all unique enrollNos that failed with "employee_not_found"
      const unlinked = await BiometricPunchLog.find({
        processingStatus: "BLOCKED",
        blockReason: "employee_not_found",
      })
        .distinct("enrollNo");

      // Also get all employees with biometricId set
      const linkedEmployees = await Employee.find({
        biometricId: { $ne: null, $exists: true },
        isDeleted: false,
        isActive: true,
      })
        .select("firstName lastName employeeId biometricId biometricDeviceSN")
        .lean();

      res.json({
        success: true,
        data: {
          unlinkedEnrollNos: unlinked,
          linkedEmployees,
          message: `${unlinked.length} enroll number(s) have no matching employee. Assign biometricId in employee profile.`,
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  };

  /* ─────────────────────────────────────────────────────────
   *  7. POST /iclock/reprocess
   *     Admin: Retry failed/unprocessed punches
   *     Useful after linking a new employee's biometricId
   * ───────────────────────────────────────────────────────── */
  static reprocessFailedPunches = async (req: Request, res: Response): Promise<void> => {
    try {
      const { enrollNo } = req.body;

      const filter: any = {
        processingStatus: { $in: ["FAILED", "BLOCKED"] },
      };
      if (enrollNo) filter.enrollNo = enrollNo;

      const failedPunches = await BiometricPunchLog.find(filter)
        .sort({ punchTime: 1 })
        .lean();

      if (!failedPunches.length) {
        res.json({ success: true, message: "No unprocessed punches found.", reprocessed: 0 });
        return;
      }

      let successCount = 0;
      let failCount = 0;

      for (const punch of failedPunches) {
        try {
          // Reset the punch log so processBiometricPunch can re-process it
          await BiometricPunchLog.findByIdAndDelete(punch._id);

          const result = await processBiometricPunch(
            punch.deviceSN,
            punch.enrollNo,
            punch.punchTime,
            punch.punchState,
            punch.verifyMethod,
            punch.rawLine
          );

          if (result.success) successCount++;
          else failCount++;
        } catch {
          failCount++;
        }
      }

      res.json({
        success: true,
        message: `Reprocessed ${failedPunches.length} punches.`,
        reprocessed: successCount,
        failed: failCount,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  };

  /* ─────────────────────────────────────────────────────────
   *  8. POST /iclock/devices
   *     Admin: Register a new biometric machine
   *     Body: { serialNumber, deviceName, location, company, branch }
   *
   *  WHY: Each machine must be registered with its company + branch
   *       so punches can be routed to the correct company's employees.
   * ───────────────────────────────────────────────────────── */
  static registerDevice = async (req: Request, res: Response): Promise<void> => {
    try {
      const { serialNumber, deviceName, location, company, branch, notes, linkAllEmployees = true } =
        req.body;
      const { companyId: scopedCompanyId, branchId: scopedBranchId } =
        BiometricController.resolveScopedContext(req);
      const companyId = scopedCompanyId || company;
      const branchId = branch ?? scopedBranchId ?? null;

      if (!serialNumber || !companyId) {
        res
          .status(400)
          .json({ success: false, message: "serialNumber and tenant/company are required" });
        return;
      }

      // Check if device SN already exists
      const existing = await BiometricDevice.findOne({
        serialNumber: serialNumber.toUpperCase(),
      });
      if (existing) {
        res.status(400).json({
          success: false,
          message: `Device "${serialNumber}" is already registered. Update it instead.`,
          data: existing,
        });
        return;
      }

      const scopeFilter: any = {
        company: companyId,
        branch: branchId || null,
        isActive: true,
      };
      const existingScopeDevice = await BiometricDevice.findOne(scopeFilter).lean();
      if (existingScopeDevice) {
        res.status(400).json({
          success: false,
          message:
            "Only one active biometric device is allowed per tenant/branch scope. Update existing device instead.",
          data: existingScopeDevice,
        });
        return;
      }

      const device = await BiometricDevice.create({
        serialNumber: serialNumber.toUpperCase(),
        deviceName,
        location,
        company: companyId,
        branch: branchId || null,
        notes,
        isActive: true,
      });

      let linkedEmployees = 0;
      let statusBackfilled = 0;
      if (linkAllEmployees) {
        const employeeFilter: any = {
          company: companyId,
          isDeleted: false,
          isActive: true,
        };
        if (branchId) {
          employeeFilter.branch = branchId;
        }
        const updateResult = await Employee.updateMany(employeeFilter, {
          $set: { biometricDeviceSN: device.serialNumber },
        });
        linkedEmployees = updateResult.modifiedCount ?? 0;

        const statusBackfillResult = await Employee.updateMany(
          {
            ...employeeFilter,
            $or: [
              { biometricEnrollmentStatus: { $exists: false } },
              { biometricEnrollmentStatus: null },
              { biometricEnrollmentStatus: "" },
            ],
          },
          { $set: { biometricEnrollmentStatus: "NOT_ENROLLED" } }
        );
        statusBackfilled = statusBackfillResult.modifiedCount ?? 0;
      }

      res.status(201).json({
        success: true,
        message: `Device "${serialNumber}" registered successfully`,
        data: {
          device,
          linkedEmployees,
          statusBackfilled,
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  };

  /* ─────────────────────────────────────────────────────────
   *  9. GET /iclock/devices
   *     Admin: List all registered biometric machines
   *     Query: company, branch, isActive
   * ───────────────────────────────────────────────────────── */
  static listDevices = async (req: Request, res: Response): Promise<void> => {
    try {
      const { company, branch, isActive } = req.query;
      const { companyId: scopedCompanyId, branchId: scopedBranchId } =
        BiometricController.resolveScopedContext(req);
      const filter: any = {};
      filter.company = scopedCompanyId || company;
      const effectiveBranch = scopedBranchId ?? (branch as string);
      if (effectiveBranch) filter.branch = effectiveBranch;
      if (isActive !== undefined) filter.isActive = isActive === "true";

      if (!filter.company) {
        res.status(400).json({ success: false, message: "company is required" });
        return;
      }

      const devices = await BiometricDevice.find(filter)
        .populate("company", "name code")
        .populate("branch", "name code")
        .sort({ createdAt: -1 })
        .lean();

      const deviceSerials = devices
        .map((device: any) => String(device.serialNumber || "").toUpperCase())
        .filter(Boolean);

      const linkedCountsRaw = deviceSerials.length
        ? await Employee.aggregate([
          {
            $match: {
              company: new Types.ObjectId(String(filter.company)),
              isDeleted: false,
              isActive: true,
              biometricDeviceSN: { $in: deviceSerials },
              ...(effectiveBranch ? { branch: new Types.ObjectId(String(effectiveBranch)) } : {}),
            },
          },
          {
            $group: {
              _id: { $toUpper: "$biometricDeviceSN" },
              count: { $sum: 1 },
            },
          },
        ])
        : [];

      const linkedCountBySerial = new Map<string, number>(
        linkedCountsRaw.map((item: any) => [String(item._id), Number(item.count || 0)])
      );

      const enrichedDevices = devices.map((device: any) => {
        const serial = String(device.serialNumber || "").toUpperCase();
        const linkedEmployeesCount = linkedCountBySerial.get(serial) || 0;
        return {
          ...device,
          linkedEmployeesCount,
          isUsersLinked: linkedEmployeesCount > 0,
        };
      });

      res.json({ success: true, data: enrichedDevices });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  };

  /* ─────────────────────────────────────────────────────────
   *  10. PATCH /iclock/devices/:id
   *      Admin: Update device details (name, location, active status)
   * ───────────────────────────────────────────────────────── */
  static updateDevice = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { deviceName, location, branch, isActive, notes, linkAllEmployees = true } = req.body;
      const { companyId: scopedCompanyId, branchId: scopedBranchId } =
        BiometricController.resolveScopedContext(req);

      const existing = await BiometricDevice.findOne({
        _id: id,
        ...(scopedCompanyId ? { company: scopedCompanyId } : {}),
        ...(scopedBranchId ? { branch: scopedBranchId } : {}),
      }).lean();

      if (!existing) {
        res.status(404).json({ success: false, message: "Device not found in tenant scope" });
        return;
      }

      const targetBranch = branch !== undefined ? branch || null : existing.branch || null;
      if (isActive !== false) {
        const duplicateScopeDevice = await BiometricDevice.findOne({
          _id: { $ne: id },
          company: existing.company,
          branch: targetBranch,
          isActive: true,
        }).lean();
        if (duplicateScopeDevice) {
          res.status(400).json({
            success: false,
            message:
              "Only one active biometric device is allowed per tenant/branch scope. Deactivate existing device first.",
            data: duplicateScopeDevice,
          });
          return;
        }
      }

      const device = await BiometricDevice.findByIdAndUpdate(
        id,
        { deviceName, location, branch: targetBranch, isActive, notes },
        { new: true, runValidators: true }
      )
        .populate("company", "name")
        .populate("branch", "name");

      if (!device) {
        res.status(404).json({ success: false, message: "Device not found" });
        return;
      }

      let linkedEmployees = 0;
      let statusBackfilled = 0;
      if (linkAllEmployees) {
        const employeeFilter: any = {
          company: existing.company,
          isDeleted: false,
          isActive: true,
        };
        if (targetBranch) {
          employeeFilter.branch = targetBranch;
        }
        const updateResult = await Employee.updateMany(employeeFilter, {
          $set: { biometricDeviceSN: device.serialNumber },
        });
        linkedEmployees = updateResult.modifiedCount ?? 0;

        const statusBackfillResult = await Employee.updateMany(
          {
            ...employeeFilter,
            $or: [
              { biometricEnrollmentStatus: { $exists: false } },
              { biometricEnrollmentStatus: null },
              { biometricEnrollmentStatus: "" },
            ],
          },
          { $set: { biometricEnrollmentStatus: "NOT_ENROLLED" } }
        );
        statusBackfilled = statusBackfillResult.modifiedCount ?? 0;
      }

      res.json({
        success: true,
        message: "Device updated",
        data: { device, linkedEmployees, statusBackfilled },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  };

  /* ─────────────────────────────────────────────────────────
   *  11. DELETE /iclock/devices/:id
   *      Admin: Remove a device registration
   * ───────────────────────────────────────────────────────── */
  static deleteDevice = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { companyId: scopedCompanyId, branchId: scopedBranchId } =
        BiometricController.resolveScopedContext(req);
      const device = await BiometricDevice.findOneAndDelete({
        _id: id,
        ...(scopedCompanyId ? { company: scopedCompanyId } : {}),
        ...(scopedBranchId ? { branch: scopedBranchId } : {}),
      });
      if (!device) {
        res.status(404).json({ success: false, message: "Device not found" });
        return;
      }
      res.json({ success: true, message: "Device removed successfully" });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  };

  private static async logInboundEvent(payload: {
    req: Request;
    eventType: "HANDSHAKE" | "PUNCH" | "GET_REQUEST" | "DEVICE_CMD";
    deviceSN: string;
    table?: string | null;
    status: "OK" | "FORBIDDEN" | "ERROR";
    rawBody?: string;
    parsedLinesCount?: number;
    note?: string;
  }): Promise<void> {
    try {
      await BiometricInboundEvent.create({
        eventType: payload.eventType,
        deviceSN: (payload.deviceSN || "UNKNOWN").toUpperCase(),
        table: payload.table || null,
        sourceIp: BiometricController.resolveSourceIp(payload.req),
        query: payload.req.query || {},
        rawBody: payload.rawBody || null,
        parsedLinesCount: payload.parsedLinesCount || 0,
        status: payload.status,
        note: payload.note || null,
      });
    } catch (err: any) {
      console.error("[Biometric] Failed to persist inbound event log:", err?.message || err);
    }
  }

  private static parseDeviceDateTime(
    dateTimeStr: string,
    timezoneOffsetMinutes: number
  ): Date {
    const match = dateTimeStr
      .trim()
      .match(
        /^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2}))?$/
      );
    if (!match) {
      return new Date(Number.NaN);
    }

    const [
      ,
      year,
      month,
      day,
      hour,
      minute,
      second = "0",
    ] = match;
    const utcMillis =
      Date.UTC(
        Number(year),
        Number(month) - 1,
        Number(day),
        Number(hour),
        Number(minute),
        Number(second)
      ) -
      timezoneOffsetMinutes * 60 * 1000;

    return new Date(utcMillis);
  }

  private static getDeviceTimezoneOffsetMinutes(): number {
    const raw = process.env.BIOMETRIC_TIMEZONE_OFFSET_MINUTES;
    const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
    return Number.isNaN(parsed) ? 330 : parsed;
  }

  private static resolveTimezoneOffsetMinutesFromRequest(req: Request): number {
    const q = req.query as Record<string, unknown>;
    const timezoneCandidates = [
      q.TimeZone,
      q.timezone,
      q.tz,
      q.time_zone,
    ];

    for (const candidate of timezoneCandidates) {
      if (typeof candidate !== "string" || !candidate.trim()) continue;
      const resolved = BiometricController.parseTimezoneOffset(candidate);
      if (resolved !== null) return resolved;
    }

    return BiometricController.getDeviceTimezoneOffsetMinutes();
  }

  private static parseTimezoneOffset(rawValue: string): number | null {
    const value = rawValue.trim();

    // Formats like +05:30 / -04:00
    const hhmmMatch = value.match(/^([+-])(\d{1,2}):(\d{2})$/);
    if (hhmmMatch) {
      const sign = hhmmMatch[1] === "-" ? -1 : 1;
      const hours = Number(hhmmMatch[2]);
      const minutes = Number(hhmmMatch[3]);
      return sign * (hours * 60 + minutes);
    }

    const numeric = Number(value);
    if (Number.isNaN(numeric)) return null;

    // Decimal hour format from some devices, e.g. 5.5
    if (Math.abs(numeric) <= 14) {
      return Math.round(numeric * 60);
    }

    // Already in minutes
    if (Math.abs(numeric) <= 14 * 60) {
      return Math.trunc(numeric);
    }

    return null;
  }

  private static normalizeIp(ip: string): string {
    return ip.replace(/^::ffff:/i, "").trim();
  }

  private static resolveSourceIp(req: Request): string {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.length > 0) {
      return BiometricController.normalizeIp(forwarded.split(",")[0]);
    }
    return BiometricController.normalizeIp(req.ip || "");
  }

  private static validateMachineRequest(req: Request): { ok: boolean; reason?: string } {
    const allowedIpRaw = (process.env.BIOMETRIC_ALLOWED_IPS || "").trim();
    if (allowedIpRaw) {
      const allowedIps = allowedIpRaw
        .split(",")
        .map((item) => BiometricController.normalizeIp(item))
        .filter(Boolean);
      const sourceIp = BiometricController.resolveSourceIp(req);
      if (!allowedIps.includes(sourceIp)) {
        return { ok: false, reason: "ip_not_allowed" };
      }
    }

    const sharedSecret = process.env.BIOMETRIC_DEVICE_SECRET;
    if (sharedSecret && sharedSecret.trim().length > 0) {
      const providedSecret =
        (typeof req.query.secret === "string" ? req.query.secret : undefined) ||
        (typeof req.headers["x-biometric-secret"] === "string"
          ? req.headers["x-biometric-secret"]
          : undefined);
      if (!providedSecret || providedSecret !== sharedSecret) {
        return { ok: false, reason: "invalid_secret" };
      }
    }

    return { ok: true };
  }

  private static resolveScopedContext(req: Request): {
    companyId?: string;
    branchId?: string | null;
    isSuperAdmin: boolean;
  } {
    const userRole = (req.user?.role as string) || "";
    const isSuperAdmin = userRole === USER_ROLES.SUPER_ADMIN;
    const tenantContext = (req as any).tenantContext;
    const queryCompany = typeof req.query.company === "string" ? req.query.company : undefined;
    const queryBranch = typeof req.query.branch === "string" ? req.query.branch : undefined;

    return {
      companyId: isSuperAdmin ? queryCompany : tenantContext?.tenantId?.toString?.(),
      branchId: queryBranch ?? tenantContext?.branchId?.toString?.() ?? null,
      isSuperAdmin,
    };
  }

  static getEnrollmentCandidates = async (req: Request, res: Response): Promise<void> => {
    try {
      const { status, search, page = "1", limit = "20" } = req.query;
      const { companyId, branchId } = BiometricController.resolveScopedContext(req);

      if (!companyId) {
        res.status(400).json({ success: false, message: "company is required" });
        return;
      }

      const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
      const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 20));

      const filter: any = {
        company: companyId,
        isDeleted: false,
        isActive: true,
      };
      if (branchId) filter.branch = branchId;
      if (status) filter.biometricEnrollmentStatus = status;
      if (search) {
        const rx = new RegExp(String(search).trim(), "i");
        filter.$or = [
          { employeeId: rx },
          { firstName: rx },
          { lastName: rx },
          { email: rx },
          { biometricId: rx },
        ];
      }

      const [employeesRaw, total] = await Promise.all([
        Employee.find(filter)
          .select(
            "employeeId firstName lastName email company branch biometricId biometricDeviceSN biometricEnrollmentStatus biometricEnrolledAt biometricEnrollmentSource biometricEnrollmentNotes"
          )
          .sort({ createdAt: -1 })
          .skip((pageNum - 1) * limitNum)
          .limit(limitNum)
          .lean(),
        Employee.countDocuments(filter),
      ]);

      const employees = employeesRaw.map((employee: any) => ({
        ...employee,
        biometricEnrollmentStatus:
          employee.biometricEnrollmentStatus || "NOT_ENROLLED",
      }));

      res.json({
        success: true,
        data: {
          employees,
          total,
          page: pageNum,
          totalPages: Math.ceil(total / limitNum),
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  };

  static mapEnrollment = async (req: Request, res: Response): Promise<void> => {
    try {
      const { employeeId } = req.params;
      const { biometricId, biometricDeviceSN, notes } = req.body;
      if (!biometricId || typeof biometricId !== "string") {
        res.status(400).json({ success: false, message: "biometricId is required" });
        return;
      }

      const { companyId } = BiometricController.resolveScopedContext(req);
      if (!companyId) {
        res.status(400).json({ success: false, message: "company is required" });
        return;
      }

      const employee = await Employee.findOneAndUpdate(
        {
          _id: employeeId,
          company: companyId,
          isDeleted: false,
        },
        {
          $set: {
            biometricId: biometricId.trim(),
            biometricDeviceSN: biometricDeviceSN?.trim() || null,
            biometricEnrollmentStatus: "ENROLLED",
            biometricEnrolledAt: new Date(),
            biometricEnrollmentSource: "ADMIN_MAPPING",
            biometricEnrollmentNotes: notes?.trim() || null,
          },
        },
        { new: true }
      ).lean();

      if (!employee) {
        res.status(404).json({ success: false, message: "Employee not found in tenant scope" });
        return;
      }

      res.json({ success: true, message: "Biometric mapping saved", data: employee });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  };

  static updateEnrollmentStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const { employeeId } = req.params;
      const { status, source, notes, biometricEnrolledAt } = req.body;
      if (!["NOT_ENROLLED", "PENDING", "ENROLLED", "FAILED"].includes(status)) {
        res.status(400).json({ success: false, message: "Invalid enrollment status" });
        return;
      }

      const { companyId } = BiometricController.resolveScopedContext(req);
      if (!companyId) {
        res.status(400).json({ success: false, message: "company is required" });
        return;
      }

      const update: any = {
        biometricEnrollmentStatus: status,
        biometricEnrollmentNotes: notes?.trim() || null,
      };
      if (source !== undefined) update.biometricEnrollmentSource = source;
      if (biometricEnrolledAt !== undefined) {
        update.biometricEnrolledAt = biometricEnrolledAt ? new Date(biometricEnrolledAt) : null;
      }

      const employee = await Employee.findOneAndUpdate(
        { _id: employeeId, company: companyId, isDeleted: false },
        { $set: update },
        { new: true }
      ).lean();

      if (!employee) {
        res.status(404).json({ success: false, message: "Employee not found in tenant scope" });
        return;
      }

      res.json({ success: true, message: "Enrollment status updated", data: employee });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  };

  static bulkMapEnrollment = async (req: Request, res: Response): Promise<void> => {
    try {
      const { mappings } = req.body;
      if (!Array.isArray(mappings) || mappings.length === 0) {
        res.status(400).json({ success: false, message: "mappings[] is required" });
        return;
      }

      const { companyId } = BiometricController.resolveScopedContext(req);
      if (!companyId) {
        res.status(400).json({ success: false, message: "company is required" });
        return;
      }

      let updated = 0;
      const failures: Array<{ employeeId: string; reason: string }> = [];

      for (const mapping of mappings) {
        try {
          if (!mapping?.employeeId || !mapping?.biometricId) {
            failures.push({
              employeeId: mapping?.employeeId || "unknown",
              reason: "employeeId and biometricId are required",
            });
            continue;
          }
          const result = await Employee.updateOne(
            { _id: mapping.employeeId, company: companyId, isDeleted: false },
            {
              $set: {
                biometricId: String(mapping.biometricId).trim(),
                biometricDeviceSN: mapping.biometricDeviceSN
                  ? String(mapping.biometricDeviceSN).trim()
                  : null,
                biometricEnrollmentStatus: "ENROLLED",
                biometricEnrolledAt: new Date(),
                biometricEnrollmentSource: "ADMIN_MAPPING",
                biometricEnrollmentNotes: mapping.notes
                  ? String(mapping.notes).trim()
                  : null,
              },
            }
          );
          if (result.matchedCount === 0) {
            failures.push({
              employeeId: mapping.employeeId,
              reason: "employee not found in tenant scope",
            });
            continue;
          }
          updated += 1;
        } catch (error: any) {
          failures.push({
            employeeId: mapping?.employeeId || "unknown",
            reason: error.message || "update_failed",
          });
        }
      }

      res.json({
        success: true,
        data: {
          total: mappings.length,
          updated,
          failed: failures.length,
          failures,
        },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  };

  static getEnrollmentPrompts = async (req: Request, res: Response): Promise<void> => {
    try {
      const { companyId, branchId } = BiometricController.resolveScopedContext(req);
      if (!companyId) {
        res.status(400).json({ success: false, message: "company is required" });
        return;
      }

      const match: any = {
        company: new Types.ObjectId(companyId),
        processingStatus: "BLOCKED",
        blockReason: { $in: ["employee_not_found", "employee_not_enrolled"] },
      };

      const grouped = await BiometricPunchLog.aggregate([
        { $match: match },
        ...(branchId
          ? [
            {
              $lookup: {
                from: "employees",
                localField: "enrollNo",
                foreignField: "biometricId",
                as: "employeeMatch",
              },
            },
            {
              $match: {
                "employeeMatch.branch": new Types.ObjectId(branchId),
              },
            },
          ]
          : []),
        {
          $group: {
            _id: "$enrollNo",
            blockedCount: { $sum: 1 },
            lastBlockedAt: { $max: "$punchTime" },
            reasons: { $addToSet: "$blockReason" },
            sampleDeviceSN: { $first: "$deviceSN" },
          },
        },
        { $sort: { lastBlockedAt: -1 } },
      ]);

      res.json({
        success: true,
        data: grouped.map((item: any) => ({
          enrollNo: item._id,
          blockedCount: item.blockedCount,
          lastBlockedAt: item.lastBlockedAt,
          reasons: item.reasons,
          targetDeviceSN: item.sampleDeviceSN || null,
        })),
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  };

  static resolveEnrollmentPrompt = async (req: Request, res: Response): Promise<void> => {
    try {
      const { enrollNo } = req.params;
      const { employeeId, biometricDeviceSN, notes, reprocess = true } = req.body;
      const { companyId } = BiometricController.resolveScopedContext(req);
      if (!companyId) {
        res.status(400).json({ success: false, message: "company is required" });
        return;
      }
      if (!employeeId) {
        res.status(400).json({ success: false, message: "employeeId is required" });
        return;
      }

      const employee = await Employee.findOneAndUpdate(
        { _id: employeeId, company: companyId, isDeleted: false },
        {
          $set: {
            biometricId: enrollNo,
            biometricDeviceSN: biometricDeviceSN?.trim() || null,
            biometricEnrollmentStatus: "ENROLLED",
            biometricEnrolledAt: new Date(),
            biometricEnrollmentSource: "ADMIN_MAPPING",
            biometricEnrollmentNotes: notes?.trim() || null,
          },
        },
        { new: true }
      ).lean();

      if (!employee) {
        res.status(404).json({ success: false, message: "Employee not found in tenant scope" });
        return;
      }

      let reprocessSummary: any = null;
      if (reprocess) {
        const blockedPunches = await BiometricPunchLog.find({
          company: companyId,
          enrollNo,
          processingStatus: "BLOCKED",
        })
          .sort({ punchTime: 1 })
          .lean();

        let successCount = 0;
        let failCount = 0;
        for (const punch of blockedPunches) {
          try {
            await BiometricPunchLog.findByIdAndDelete(punch._id);
            const result = await processBiometricPunch(
              punch.deviceSN,
              punch.enrollNo,
              punch.punchTime,
              punch.punchState,
              punch.verifyMethod,
              punch.rawLine
            );
            if (result.success) successCount += 1;
            else failCount += 1;
          } catch {
            failCount += 1;
          }
        }

        reprocessSummary = {
          total: blockedPunches.length,
          reprocessed: successCount,
          failed: failCount,
        };
      }

      res.json({
        success: true,
        message: "Prompt resolved and employee enrolled",
        data: { employee, reprocess: reprocessSummary },
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  };
}
