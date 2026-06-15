import Leave, { ILeave } from "./leave.model";
import LeaveType from "./leaveType.model";
import EmployeeLeaveBalance from "./employeeLeaveBalance.model";
import LeaveTransaction from "./leaveTransaction.model";
import Employee from "../employee/employee.model";
import Attendance from "../attendence/attendance.model";
import { Types } from "mongoose";
import { HttpStatusCode } from "axios";
import AppError from "../../errors/AppError";
import { getStartOfDayInTimeZone } from "../../utils/timezone";

const STORAGE_TZ = process.env.APP_TIMEZONE || "Asia/Kolkata";
const toStorageDay = (d: Date) => getStartOfDayInTimeZone(d, STORAGE_TZ);

export class LeaveService {
  /* =============================
          APPLY LEAVE
     ============================= */
  static async applyLeave(
    payload: {
      leaveType: string;
      startDate: string | Date;
      endDate: string | Date;
      reason: string;
      isHalfDay?: boolean;
      halfDayType?: "First-Half" | "Second-Half";
      attachments?: string[];
      adminOverride?: boolean;
    },
    employeeId: Types.ObjectId,
    createdBy: Types.ObjectId
  ) {
    const employee = await Employee.findById(employeeId);
    if (!employee) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Employee not found!"
      );
    }

    const startDate = new Date(payload.startDate);
    const endDate = new Date(payload.endDate);

    if (startDate > endDate) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "End date must be after start date!"
      );
    }

    // Calculate total days
    const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
    let totalDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;

    if (payload.isHalfDay) {
      if (startDate.getTime() !== endDate.getTime()) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          "Half day leave can only be applied for a single day!"
        );
      }
      totalDays = 0.5;
    }

    let isLWP = false;
    let lwpDays = 0;
    let leaveTypeName = "Leave";
    let leaveTypeCode = "Leave"; // short code for attendance note (e.g. CL, PL, LWP)
    let leaveTypeId = undefined;

    if (payload.leaveType === "LWP") {
      isLWP = true;
      lwpDays = totalDays;
      leaveTypeName = "LWP";
      leaveTypeCode = "LWP";
    } else {
      // Validate leave type exists and is active
      const leaveType = await LeaveType.findOne({
        _id: payload.leaveType,
        company: employee.company,
        status: "Active",
        isDeleted: false,
      });

      if (!leaveType) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          "Invalid or inactive leave type!"
        );
      }

      leaveTypeId = leaveType._id;
      leaveTypeName = leaveType.name;
      leaveTypeCode = leaveType.code || leaveType.name; // use short code if available

      // Minimum Days per Request Check
      const isHalfDayBypass = payload.isHalfDay && leaveType.minDaysPerRequest <= 1;
      if (leaveType.minDaysPerRequest && totalDays < leaveType.minDaysPerRequest && !isHalfDayBypass && !payload.adminOverride) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          `You must apply for a minimum of ${leaveType.minDaysPerRequest} days for '${leaveType.name}'.`
        );
      }

      // Employment Service Waiting Period Check
      if (leaveType.waitingPeriodMonths && leaveType.waitingPeriodMonths > 0 && !payload.adminOverride) {
        const jd = employee.dateOfJoining || employee.joiningDate;
        if (jd) {
          const joiningDate = new Date(jd);
          let monthsDiff = (startDate.getFullYear() - joiningDate.getFullYear()) * 12;
          monthsDiff -= joiningDate.getMonth();
          monthsDiff += startDate.getMonth();
          if (startDate.getDate() < joiningDate.getDate()) {
            monthsDiff--;
          }
          if (monthsDiff < leaveType.waitingPeriodMonths) {
            throw new AppError(
              HttpStatusCode.BadRequest,
              "Request Failed",
              `You can only apply for '${leaveType.name}' after completing ${leaveType.waitingPeriodMonths} months of service.`
            );
          }
        }
      }

      // Probation Check
      if (leaveType.allowDuringProbation === false && !payload.adminOverride) {
        const joinDate = employee.joiningDate || employee.dateOfJoining;
        let probationEnd = employee.probationEndDate;
        
        if (!probationEnd && joinDate) {
          // Default to 3 months from joining if not explicitly set
          probationEnd = new Date(joinDate);
          probationEnd.setMonth(probationEnd.getMonth() + 3);
        }

        if (probationEnd && startDate < probationEnd) {
          throw new AppError(
            HttpStatusCode.BadRequest,
            "Request Failed",
            `You cannot apply for '${leaveType.name}' during your probation period.`
          );
        }
      }

      // Check leave balance from EmployeeLeaveBalance
      const year = startDate.getFullYear();
      let allocatedLeaves = leaveType.totalLeaves;
      if ((leaveType as any).isProRata) {
        const jd = employee.dateOfJoining || employee.joiningDate;
        if (jd) {
          const joiningDate = new Date(jd);
          const joiningYear = joiningDate.getFullYear();
          if (joiningYear === year) {
            const joiningMonth = joiningDate.getMonth(); // 0-indexed: Jan = 0
            const remainingMonths = 12 - joiningMonth;
            const proRated = (leaveType.totalLeaves / 12) * remainingMonths;
            allocatedLeaves = Math.round(proRated * 2) / 2;
          } else if (joiningYear > year) {
            allocatedLeaves = 0;
          }
        }
      }

      const leaveBalance = await EmployeeLeaveBalance.findOneAndUpdate(
        {
          employee: employeeId,
          leaveType: payload.leaveType,
          year,
        },
        {
          $setOnInsert: {
            employee: employeeId,
            company: employee.company,
            branch: employee.branch,
            leaveType: leaveType._id,
            year,
            totalLeaves: allocatedLeaves,
            usedLeaves: 0,
            remainingLeaves: allocatedLeaves,
          },
        },
        { upsert: true, new: true }
      );

      if (!leaveBalance) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Failed to prepare leave balance",
          `No leave balance found for '${leaveType.name}'. Please contact your admin.`
        );
      }

      // Check if leave type is paid or unpaid
      if (leaveType.isPaid === false) {
        isLWP = true;
        lwpDays = totalDays;
      } else {
        // Find total pending leaves for this leave type in the current year
        const startOfYear = new Date(year, 0, 1);
        const endOfYear = new Date(year, 11, 31, 23, 59, 59);
        const pendingLeaves = await Leave.find({
          employee: employeeId,
          leaveType: payload.leaveType,
          status: "Pending",
          startDate: { $gte: startOfYear, $lte: endOfYear }
        });
        const pendingDays = pendingLeaves.reduce((acc, l) => acc + l.totalDays, 0);
        
        // Calculate effective available balance
        const effectiveAvailable = leaveBalance.remainingLeaves - pendingDays;

        if (effectiveAvailable < totalDays) {
          if (!leaveType.allowNegativeBalance && !payload.adminOverride) {
            throw new AppError(
              HttpStatusCode.BadRequest,
              "Request Failed",
              `Insufficient '${leaveType.name}' balance! Available: ${effectiveAvailable} days (after deducting ${pendingDays} pending days), Requested: ${totalDays} days.`
            );
          } else if (!leaveType.allowNegativeBalance && payload.adminOverride) {
            // If negative is not allowed but admin overrode, excess is LWP
            isLWP = true;
            lwpDays = totalDays - effectiveAvailable;
            if (lwpDays < 0) lwpDays = 0;
          }
        }
      }

      // Add monthly cap validation (month-wise override → employee-level global override → leave type default)
      const monthIdx = startDate.getMonth();
      let effectiveMonthlyCap = null;

      if (leaveBalance.monthWiseCaps && leaveBalance.monthWiseCaps.length === 12 && leaveBalance.monthWiseCaps[monthIdx] != null) {
        effectiveMonthlyCap = leaveBalance.monthWiseCaps[monthIdx];
      } else {
        effectiveMonthlyCap = leaveBalance.monthlyCap ?? leaveType.monthlyCap;
      }

      if (effectiveMonthlyCap !== null) {
        const startOfMonth = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
        const endOfMonth = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 0, 23, 59, 59);

        const monthlyLeaves = await Leave.find({
          employee: employeeId,
          leaveType: payload.leaveType,
          status: { $in: ["Approved", "Pending"] },
          startDate: { $gte: startOfMonth, $lte: endOfMonth },
        });

        const daysTakenThisMonth = monthlyLeaves.reduce((acc, l) => acc + l.totalDays, 0);
        if (daysTakenThisMonth + totalDays > effectiveMonthlyCap && !payload.adminOverride) {
          throw new AppError(
            HttpStatusCode.BadRequest,
            "Request Failed",
            `Monthly cap of ${effectiveMonthlyCap} exceeded for '${leaveType.name}' in this month.`
          );
        }
      }
    }

    // Check for overlapping leaves
    const overlappingLeave = await Leave.findOne({
      employee: employeeId,
      status: { $in: ["Pending", "Approved"] },
      $or: [{ startDate: { $lte: endDate }, endDate: { $gte: startDate } }],
    });

    if (overlappingLeave) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "You already have a leave request for these dates!"
      );
    }

    const leave = await Leave.create({
      employee: employeeId,
      company: employee.company,
      branch: employee.branch,
      leaveType: leaveTypeId,
      leaveTypeName,
      startDate,
      endDate,
      totalDays,
      isHalfDay: payload.isHalfDay || false,
      halfDayType: payload.halfDayType,
      reason: payload.reason,
      attachments: payload.attachments,
      isLWP,
      lwpDays,
      adminOverride: payload.adminOverride || false,
      createdBy,
    });

    // ── Immediately mark attendance as On-Leave (ONLY if leave is Approved) ──
    if (leave.status === "Approved") {
      const leaveCodeForNote = payload.isHalfDay ? `H-${leaveTypeCode}` : leaveTypeCode;
      for (
        let date = new Date(startDate);
        date <= endDate;
        date.setDate(date.getDate() + 1)
      ) {
        const dateOnly = toStorageDay(new Date(date)); // IST midnight → matches attendance.service
        // Update status+notes on existing records too; only set structural fields on insert
        await Attendance.findOneAndUpdate(
          {
            employee: employeeId,
            date: dateOnly,
            checkIn: { $exists: false }, // don't overwrite actual punch-in records
          },
          {
            $set: {
              status: "On-Leave",
              notes: leaveCodeForNote,
            },
            $setOnInsert: {
              employee: employeeId,
              company: employee.company,
              branch: employee.branch,
              date: dateOnly,
              checkInMethod: "Manual",
              createdBy,
            },
          },
          { upsert: true, new: true }
        );
      }
    }

    return leave;
  }

  /* =============================
          GET ALL LEAVES
     ============================= */
  static async getAllLeaves(
    filter: Record<string, any>,
    query: { page?: number; limit?: number } = { page: 1, limit: 10 }
  ) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const leaves = await Leave.find(filter)
      .select("-__v")
      .populate("employee", "employeeId firstName lastName email")
      .populate("company", "name code")
      .populate("leaveType", "name code")
      .populate("approvedBy", "name email")
      .limit(limit)
      .skip(skip)
      .sort({ createdAt: -1 })
      .lean();

    const total = await Leave.countDocuments(filter);

    return {
      leaves,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  /* =============================
          GET LEAVE BY ID
     ============================= */
  static async getLeaveById(_id: string | Types.ObjectId) {
    const leave = await Leave.findById(_id)
      .select("-__v")
      .populate("employee", "employeeId firstName lastName email")
      .populate("company", "name code")
      .populate("leaveType", "name code totalLeaves")
      .populate("approvedBy", "name email")
      .lean();

    if (!leave) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Leave not found!"
      );
    }

    return leave;
  }

  /* =============================
          APPROVE LEAVE
     ============================= */
  static async approveLeave(
    _id: Types.ObjectId,
    approvedBy: Types.ObjectId,
    approvalComment?: string
  ) {
    const leave = await Leave.findById(_id).populate("leaveType", "code");

    if (!leave) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Leave not found!"
      );
    }

    if (leave.status !== "Pending") {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        `Leave is already ${leave.status.toLowerCase()}!`
      );
    }

    // Deduct from EmployeeLeaveBalance
    if (leave.leaveType) {
      const year = new Date(leave.startDate).getFullYear();
      const balanceDoc = await EmployeeLeaveBalance.findOne({
        employee: leave.employee,
        leaveType: leave.leaveType,
        year,
      });

      if (balanceDoc) {
        balanceDoc.usedLeaves = (balanceDoc.usedLeaves || 0) + leave.totalDays;
        balanceDoc.remainingLeaves = balanceDoc.totalLeaves - balanceDoc.usedLeaves;
        await balanceDoc.save();

        // Create transaction
        await LeaveTransaction.create({
          employee: leave.employee,
          company: leave.company,
          branch: leave.branch,
          leaveType: leave.leaveType,
          transactionType: "Debit",
          amount: leave.totalDays,
          balanceAfter: balanceDoc.remainingLeaves,
          description: `Leave Approved for ${leave.totalDays} days`,
          date: new Date(),
          relatedLeave: leave._id,
          createdBy: approvedBy,
        });
      }
    }

    // Update/confirm attendance records as On-Leave for the approved leave days
    // (Records were already created at apply time; this ensures notes & status are correct)
    const startDate = new Date(leave.startDate);
    const endDate = new Date(leave.endDate);

    const attendanceCode = leave.leaveType
      ? ((leave.leaveType as any).code || leave.leaveTypeName)
      : leave.leaveTypeName;
    const attendanceNote = leave.isHalfDay
      ? `H-${attendanceCode}`
      : attendanceCode;

    for (
      let date = new Date(startDate);
      date <= endDate;
      date.setDate(date.getDate() + 1)
    ) {
      const dateOnly = new Date(date);
      dateOnly.setHours(0, 0, 0, 0);

      await Attendance.findOneAndUpdate(
        { employee: leave.employee, date: dateOnly },
        {
          $set: {
            status: "On-Leave",
            notes: attendanceNote,
          },
          $setOnInsert: {
            employee: leave.employee,
            company: leave.company,
            branch: leave.branch,
            date: dateOnly,
            checkInMethod: "Manual",
            createdBy: approvedBy,
          },
        },
        { upsert: true, new: true }
      );
    }

    leave.status = "Approved";
    leave.approvedBy = approvedBy;
    leave.approvedAt = new Date();
    if (approvalComment) leave.approvalComment = approvalComment;
    await leave.save();

    return leave;
  }

  /* =============================
          REJECT LEAVE
     ============================= */
  static async rejectLeave(
    _id: Types.ObjectId,
    rejectionReason: string,
    rejectedBy: Types.ObjectId
  ) {
    const leave = await Leave.findById(_id);

    if (!leave) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Leave not found!"
      );
    }

    if (leave.status !== "Pending") {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        `Leave is already ${leave.status.toLowerCase()}!`
      );
    }

    leave.status = "Rejected";
    leave.rejectionReason = rejectionReason;
    leave.approvedBy = rejectedBy;
    leave.approvedAt = new Date();
    await leave.save();

    // Remove the On-Leave attendance records that were created on application
    const rejStart = new Date(leave.startDate);
    const rejEnd = new Date(leave.endDate);
    await Attendance.deleteMany({
      employee: leave.employee,
      date: { $gte: rejStart, $lte: rejEnd },
      status: "On-Leave",
      checkIn: { $exists: false }, // only remove records with no actual punch-in
    });

    return leave;
  }

  /* =============================
          CANCEL LEAVE
     ============================= */
  static async cancelLeave(
    _id: Types.ObjectId,
    cancellationReason: string,
    cancelledBy: Types.ObjectId
  ) {
    const leave = await Leave.findById(_id);

    if (!leave) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Leave not found!"
      );
    }

    if (leave.status === "Cancelled") {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Leave is already cancelled!"
      );
    }

    // If was approved, restore leave balance
    if (leave.status === "Approved") {
      if (leave.leaveType) {
        const year = new Date(leave.startDate).getFullYear();
        const balanceDoc = await EmployeeLeaveBalance.findOne({
          employee: leave.employee,
          leaveType: leave.leaveType,
          year,
        });

        if (balanceDoc) {
          balanceDoc.usedLeaves = Math.max(
            0,
            (balanceDoc.usedLeaves || 0) - leave.totalDays
          );
          balanceDoc.remainingLeaves = balanceDoc.totalLeaves - balanceDoc.usedLeaves;
          await balanceDoc.save();

          // Create transaction for credit
          await LeaveTransaction.create({
            employee: leave.employee,
            company: leave.company,
            branch: leave.branch,
            leaveType: leave.leaveType,
            transactionType: "Credit",
            amount: leave.totalDays,
            balanceAfter: balanceDoc.remainingLeaves,
            description: `Leave Cancelled & Balance Restored`,
            date: new Date(),
            relatedLeave: leave._id,
            createdBy: cancelledBy,
          });
        }
      }

      // Remove attendance entries for approved leave
      const startDate = new Date(leave.startDate);
      const endDate = new Date(leave.endDate);

      await Attendance.deleteMany({
        employee: leave.employee,
        date: { $gte: startDate, $lte: endDate },
        status: "On-Leave",
        checkIn: { $exists: false },
      });
    } else {
      // Pending leave cancelled — remove the On-Leave records created on application
      const startDate = new Date(leave.startDate);
      const endDate = new Date(leave.endDate);
      await Attendance.deleteMany({
        employee: leave.employee,
        date: { $gte: startDate, $lte: endDate },
        status: "On-Leave",
        checkIn: { $exists: false },
      });
    }

    leave.status = "Cancelled";
    leave.cancelledBy = cancelledBy;
    leave.cancelledAt = new Date();
    leave.cancellationReason = cancellationReason;
    await leave.save();

    return leave;
  }

  /* =============================
          GET EMPLOYEE LEAVES
     ============================= */
  static async getEmployeeLeaves(
    employeeId: Types.ObjectId,
    year?: number
  ) {
    const filter: Record<string, any> = { employee: employeeId };

    if (year) {
      filter.startDate = {
        $gte: new Date(year, 0, 1),
        $lte: new Date(year, 11, 31),
      };
    }

    const leaves = await Leave.find(filter)
      .select("-__v")
      .populate("leaveType", "name code")
      .sort({ startDate: -1 })
      .lean();

    return leaves;
  }

  /* =============================
          GET LEAVE BALANCE
     ============================= */
  static async getLeaveBalance(
    employeeId: Types.ObjectId,
    year?: number
  ) {
    const targetYear = year || new Date().getFullYear();

    const balances = await EmployeeLeaveBalance.find({
      employee: employeeId,
      year: targetYear,
    })
      .populate("leaveType", "name code totalLeaves description status isDeleted")
      .lean();

    // Deduct pending leaves for accurate UI display
    const startOfYear = new Date(targetYear, 0, 1);
    const endOfYear = new Date(targetYear, 11, 31, 23, 59, 59);

    const pendingLeaves = await Leave.find({
      employee: employeeId,
      status: "Pending",
      startDate: { $gte: startOfYear, $lte: endOfYear }
    }).lean();

    const activeBalances = [];

    for (const balance of balances) {
      const lt = balance.leaveType as any;
      // Skip if the leave type has been deleted or is set to Inactive
      if (!lt || lt.isDeleted === true || lt.status !== "Active") {
        continue;
      }

      let pendingDaysForThisType = 0;
      const ltId = lt._id?.toString() || lt.toString();

      pendingLeaves.forEach(l => {
        if (l.leaveType?.toString() === ltId) {
          pendingDaysForThisType += l.totalDays;
        }
      });
      balance.remainingLeaves = Math.max(0, balance.remainingLeaves - pendingDaysForThisType);
      activeBalances.push(balance);
    }

    return activeBalances;
  }

  /* =============================
          UPDATE LEAVE BALANCE
     ============================= */
  static async updateLeaveBalance(
    balanceId: Types.ObjectId,
    totalLeaves: number,
    updatedBy: Types.ObjectId,
    monthlyCap?: number | null,
    monthWiseCaps?: (number | null)[]
  ) {
    const balance = await EmployeeLeaveBalance.findById(balanceId);
    if (!balance) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Leave balance not found!");
    }

    const oldTotal = balance.totalLeaves;
    const oldCap = balance.monthlyCap;
    balance.totalLeaves = totalLeaves;
    balance.remainingLeaves = totalLeaves - (balance.usedLeaves || 0);

    // Update monthly cap if provided (null = remove override, use leave type default)
    if (monthlyCap !== undefined) {
      balance.monthlyCap = monthlyCap;
    }

    if (monthWiseCaps !== undefined) {
      balance.monthWiseCaps = monthWiseCaps as any;
    }

    await balance.save();

    // Create transaction log
    const parts: string[] = [];
    if (oldTotal !== totalLeaves) parts.push(`Total Leaves: ${oldTotal} → ${totalLeaves}`);
    if (monthlyCap !== undefined && oldCap !== monthlyCap) {
      parts.push(`Monthly Cap: ${oldCap ?? 'default'} → ${monthlyCap ?? 'default'}`);
    }

    await LeaveTransaction.create({
      employee: balance.employee,
      company: balance.company,
      branch: balance.branch,
      leaveType: balance.leaveType,
      transactionType: "Adjustment",
      amount: totalLeaves - oldTotal,
      balanceAfter: balance.remainingLeaves,
      description: parts.length > 0 ? parts.join(', ') + ' by Admin' : `Adjusted by Admin`,
      date: new Date(),
      createdBy: updatedBy,
    });

    return balance;
  }

  /* =============================
          GET PENDING LEAVES COUNT
     ============================= */
  static async getPendingLeavesCount(
    companyId: Types.ObjectId,
    branchId?: Types.ObjectId
  ) {
    const filter: Record<string, any> = {
      company: companyId,
      status: "Pending",
    };
    if (branchId) filter.branch = branchId;

    return await Leave.countDocuments(filter);
  }

  /* =============================
          GET LEAVE STATS
     ============================= */
  static async getLeaveStats(
    companyId: Types.ObjectId,
    year?: number,
    branchId?: Types.ObjectId
  ) {
    const currentYear = year || new Date().getFullYear();
    const startOfYear = new Date(currentYear, 0, 1);
    const endOfYear = new Date(currentYear, 11, 31);

    const baseFilter: Record<string, any> = {
      company: companyId,
      startDate: { $gte: startOfYear, $lte: endOfYear },
    };
    if (branchId) baseFilter.branch = branchId;

    const [total, pending, approved, rejected] = await Promise.all([
      Leave.countDocuments({ ...baseFilter }),
      Leave.countDocuments({ ...baseFilter, status: "Pending" }),
      Leave.countDocuments({ ...baseFilter, status: "Approved" }),
      Leave.countDocuments({ ...baseFilter, status: "Rejected" }),
    ]);

    return { total, pending, approved, rejected, year: currentYear };
  }
}
