import { Request, Response } from "express";
import { processBiometricPunch } from "./biometric.service";
import BiometricPunchLog from "./biometric.model";
import BiometricDevice from "./biometric.device.model";
import Employee from "../employee/employee.model";

/**
 * ============================================================
 *  BiometricController
 * ============================================================
 *  Handles all incoming HTTP requests from the eSSL machine
 *  and admin API calls related to biometric attendance.
 * ============================================================
 */
export class BiometricController {

  /* ─────────────────────────────────────────────────────────
   *  1. GET /iclock/cdata
   *     Machine heartbeat / initial handshake
   *     eSSL machine calls this first to confirm server is alive
   *     and to sync its clock.
   * ───────────────────────────────────────────────────────── */
  static handshake = async (req: Request, res: Response): Promise<void> => {
    const sn = (req.query.SN as string) || "UNKNOWN";
    const table = (req.query.table as string) || "";

    console.log(`[eSSL] 🤝 Handshake from device SN: ${sn}, table: ${table}`);

    res.set("Content-Type", "text/plain");

    // Format current server time as required by eSSL protocol
    // const now = new Date();
    // const pad = (n: number) => String(n).padStart(2, "0");
    // const timeStr = [
    //   `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    //   `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`,
    // ].join(" ");

    const now = new Date();

    // convert server time → IST
    const istOffset = 5.5 * 60; // minutes
    const utc = now.getTime() + now.getTimezoneOffset() * 60000;
    const istTime = new Date(utc + istOffset * 60000);

    const pad = (n: number) => String(n).padStart(2, "0");

    const timeStr = [
      `${istTime.getFullYear()}-${pad(istTime.getMonth() + 1)}-${pad(istTime.getDate())}`,
      `${pad(istTime.getHours())}:${pad(istTime.getMinutes())}:${pad(istTime.getSeconds())}`,
    ].join(" ");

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
        `TimeZone=8`,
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

    res.set("Content-Type", "text/plain");

    // Only process attendance log data
    if (table !== "ATTLOG") {
      console.log(`[eSSL] ℹ️  Non-ATTLOG table received from ${sn}: "${table}"`);
      res.send("OK");
      return;
    }

    // raw body is plain text (express.text middleware parses it)
    const rawBody: string =
      typeof req.body === "string" ? req.body : req.body?.toString?.() || "";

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

        // Parse datetime — replace space with T for ISO format
        // 🛑 IMPORTANT: Append +05:30 so Node.js explicitly treats this as Indian Standard Time
        // Without this, many servers parse "YYYY-MM-DDTHH:mm:ss" as UTC, causing a +5:30 offset in the frontend.
        const punchTime = new Date(dateTimeStr.replace(" ", "T") + "+05:30");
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

    // eSSL machine MUST receive "OK" otherwise it will retry
    res.send("OK");
  };

  /* ─────────────────────────────────────────────────────────
   *  3. GET /iclock/getrequest
   *     Some eSSL firmware versions poll this for commands
   * ───────────────────────────────────────────────────────── */
  static getRequest = (_req: Request, res: Response): void => {
    res.set("Content-Type", "text/plain");
    res.send("OK");
  };

  /* ─────────────────────────────────────────────────────────
   *  4. POST /iclock/devicecmd
   *     Machine sends command acknowledgment here
   * ───────────────────────────────────────────────────────── */
  static deviceCmd = (_req: Request, res: Response): void => {
    res.set("Content-Type", "text/plain");
    res.send("OK");
  };

  /* ─────────────────────────────────────────────────────────
   *  5. GET /iclock/punch-logs
   *     Admin: View all raw punch logs (for debugging)
   *     Query params: deviceSN, enrollNo, processed, page, limit
   * ───────────────────────────────────────────────────────── */
  static getPunchLogs = async (req: Request, res: Response): Promise<void> => {
    try {
      const {
        deviceSN,
        enrollNo,
        processed,
        page = "1",
        limit = "50",
      } = req.query;

      const filter: any = {};
      if (deviceSN) filter.deviceSN = deviceSN;
      if (enrollNo) filter.enrollNo = enrollNo;
      if (processed !== undefined) {
        filter.processed = processed === "true";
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
        processed: false,
        processingError: { $regex: /No employee found/i },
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

      const filter: any = { processed: false };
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
      const { serialNumber, deviceName, location, company, branch, notes } = req.body;

      if (!serialNumber || !company) {
        res.status(400).json({ success: false, message: "serialNumber and company are required" });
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

      const device = await BiometricDevice.create({
        serialNumber: serialNumber.toUpperCase(),
        deviceName,
        location,
        company,
        branch: branch || null,
        notes,
        isActive: true,
      });

      res.status(201).json({
        success: true,
        message: `Device "${serialNumber}" registered successfully`,
        data: device,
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
      const filter: any = {};
      if (company) filter.company = company;
      if (branch) filter.branch = branch;
      if (isActive !== undefined) filter.isActive = isActive === "true";

      const devices = await BiometricDevice.find(filter)
        .populate("company", "name code")
        .populate("branch", "name code")
        .sort({ createdAt: -1 })
        .lean();

      res.json({ success: true, data: devices });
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
      const { deviceName, location, branch, isActive, notes } = req.body;

      const device = await BiometricDevice.findByIdAndUpdate(
        id,
        { deviceName, location, branch: branch || null, isActive, notes },
        { new: true, runValidators: true }
      )
        .populate("company", "name")
        .populate("branch", "name");

      if (!device) {
        res.status(404).json({ success: false, message: "Device not found" });
        return;
      }

      res.json({ success: true, message: "Device updated", data: device });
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
      const device = await BiometricDevice.findByIdAndDelete(id);
      if (!device) {
        res.status(404).json({ success: false, message: "Device not found" });
        return;
      }
      res.json({ success: true, message: "Device removed successfully" });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  };
}
