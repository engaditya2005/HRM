import mongoose from "mongoose";
import Attendance from "../attendence/attendance.model";
import Leave from "../leave/leave.model";
import Employee from "../employee/employee.model";
import {
  formatDateTimeInTimeZone,
  getDefaultTimeZone,
} from "../../utils/timezone";

const getZonedDateParts = (date: Date, timeZone: string) => {
  const [dateKey] = formatDateTimeInTimeZone(date, timeZone).split(" ");
  const [year, month, day] = dateKey.split("-").map(Number);
  return { year, month, day, dateKey };
};

const zonedWallTimeToUtc = (
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  ms: number,
  timeZone: string
): Date => {
  const guessUtc = Date.UTC(year, month - 1, day, hour, minute, second, ms);
  const formatted = formatDateTimeInTimeZone(new Date(guessUtc), timeZone);
  const [dateStr, timeStr] = formatted.split(" ");
  const [fy, fm, fd] = dateStr.split("-").map(Number);
  const [fh, fmin, fs] = timeStr.split(":").map(Number);
  const zonedAsUtc = Date.UTC(fy, fm - 1, fd, fh, fmin, fs, ms);
  return new Date(guessUtc - (zonedAsUtc - guessUtc));
};

const formatEmpName = (firstName?: string, lastName?: string) => {
  const f = (firstName || "").trim();
  const l = (lastName || "").trim();
  if (!l || l.toUpperCase() === "NA" || l.toUpperCase() === "N/A") return f || "Unknown";
  return `${f} ${l}`.trim();
};

export class ReportsService {
  async getAttendanceReport(tenantId: string | mongoose.Types.ObjectId | undefined, startDate: string | Date, endDate: string | Date) {
    const startStr = startDate instanceof Date ? startDate.toISOString().split("T")[0] : String(startDate);
    const endStr = endDate instanceof Date ? endDate.toISOString().split("T")[0] : String(endDate);

    const start = new Date(`${startStr}T00:00:00.000+05:30`);
    const end = new Date(`${endStr}T23:59:59.999+05:30`);

    const matchStage: any = {
      date: { $gte: start, $lte: end },
    };

    if (tenantId) {
      matchStage.company = new mongoose.Types.ObjectId(tenantId.toString());
    }

    console.log("[Attendance Report Debug] Match Stage:", JSON.stringify(matchStage, null, 2));

    const attendances = await Attendance.aggregate([
      {
        $match: matchStage,
      },
      {
        $group: {
          _id: "$employee",
          presentDays: {
            $sum: {
              $cond: [{ $in: ["$status", ["Present", "Late"]] }, 1, 0]
            }
          },
          halfDays: {
            $sum: {
              $cond: [{ $eq: ["$status", "Half-Day"] }, 1, 0]
            }
          },
          absentDays: {
            $sum: {
              $cond: [{ $eq: ["$status", "Absent"] }, 1, 0]
            }
          },
          lateCount: {
            $sum: {
              $cond: [{ $eq: ["$isLate", true] }, 1, 0]
            }
          },
          mcoCount: {
            $sum: {
              $cond: [{ $eq: ["$status", "MCO"] }, 1, 0]
            }
          },
          leaveDays: {
            $sum: {
              $cond: [{ $eq: ["$status", "On-Leave"] }, 1, 0]
            }
          },
          weeklyOffDays: {
            $sum: {
              $cond: [{ $in: ["$status", ["Week-Off", "Weekly Off"]] }, 1, 0]
            }
          },
          holidayDays: {
            $sum: {
              $cond: [{ $eq: ["$status", "Holiday"] }, 1, 0]
            }
          },
          overtimeHours: { $sum: "$otApprovedHours" },
        }
      },
      {
        $lookup: {
          from: "employees",
          localField: "_id",
          foreignField: "_id",
          as: "employee"
        }
      },
      { $unwind: { path: "$employee", preserveNullAndEmptyArrays: false } },
      {
        $match: {
          "employee.isActive": true,
          "employee.isOfferAccepted": true,
          "employee.isDeleted": { $ne: true }
        }
      },
      {
        $lookup: {
          from: "departments",
          localField: "employee.department",
          foreignField: "_id",
          as: "department"
        }
      },
      { $unwind: { path: "$department", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          employeeId: "$employee.employeeId",
          firstName: "$employee.firstName",
          lastName: "$employee.lastName",
          departmentName: "$department.name",
          presentDays: 1,
          halfDays: 1,
          absentDays: 1,
          leaveDays: 1,
          lateCount: 1,
          mcoCount: 1,
          weeklyOffDays: 1,
          holidayDays: 1,
          overtimeHours: 1,
        }
      },
      { $sort: { employeeId: 1 } }
    ]);

    const dateStart = new Date(startDate);
    const dateEnd = new Date(endDate);
    dateStart.setHours(0, 0, 0, 0);
    dateEnd.setHours(0, 0, 0, 0);
    const totalDays = Math.round((dateEnd.getTime() - dateStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    // Fetch approved half-day leaves in this period to offset unpaid portion of half-days
    const leaveFilter: any = {
      status: "Approved",
      isHalfDay: true,
      startDate: { $gte: start },
      endDate: { $lte: end },
    };
    if (tenantId) {
      leaveFilter.company = new mongoose.Types.ObjectId(tenantId.toString());
    }
    const approvedHalfDayLeaves = await Leave.find(leaveFilter).lean();

    // Fetch LWP leaves in this period
    const lwpFilter: any = {
      status: "Approved",
      isLWP: true,
      startDate: { $lte: end },
      endDate: { $gte: start },
    };
    if (tenantId) {
      lwpFilter.company = new mongoose.Types.ObjectId(tenantId.toString());
    }
    const lwpLeaves = await Leave.find(lwpFilter).lean();

    const rawLwpAttendances = await Attendance.find({
      ...matchStage,
      status: { $in: ["On-Leave", "Half-Day"] }
    }).select("employee date status").lean();

    const lwpDaysByEmployee: Record<string, number> = {};
    const approvedHalfDaysCountByEmployee: Record<string, number> = {};

    rawLwpAttendances.forEach(att => {
      const empId = att.employee.toString();
      const attDate = new Date(att.date);
      attDate.setHours(0, 0, 0, 0);

      // 1. Check for exact match with approved half-day leaves
      if (att.status === "Half-Day") {
        const matchedHalfLeave = approvedHalfDayLeaves.find((leave) => {
          if (leave.employee.toString() !== empId) return false;
          const lStart = new Date(leave.startDate);
          const lEnd = new Date(leave.endDate);
          lStart.setHours(0, 0, 0, 0);
          lEnd.setHours(0, 0, 0, 0);
          return attDate >= lStart && attDate <= lEnd;
        });

        if (matchedHalfLeave) {
          approvedHalfDaysCountByEmployee[empId] = (approvedHalfDaysCountByEmployee[empId] || 0) + 1;
        }
      }

      // 2. Check for LWP
      const matchedLwpLeave = lwpLeaves.find((leave) => {
        if (leave.employee.toString() !== empId) return false;
        const lStart = new Date(leave.startDate);
        const lEnd = new Date(leave.endDate);
        lStart.setHours(0, 0, 0, 0);
        lEnd.setHours(0, 0, 0, 0);
        return attDate >= lStart && attDate <= lEnd;
      });

      if (matchedLwpLeave) {
        if (att.status === "Half-Day") {
          lwpDaysByEmployee[empId] = (lwpDaysByEmployee[empId] || 0) + 0.5;
        } else {
          lwpDaysByEmployee[empId] = (lwpDaysByEmployee[empId] || 0) + (matchedLwpLeave.isHalfDay ? 0.5 : 1);
        }
      }
    });

    return attendances.map(record => {
      const weeklyOff = record.weeklyOffDays || 0;
      const holiday = record.holidayDays || 0;
      const mco = record.mcoCount || 0;
      const empId = record._id.toString();
      
      const present = (record.presentDays || 0) + (record.halfDays || 0) * 0.5;
      
      // If employee worked a half-day and has an approved half-day leave FOR THAT EXACT DATE,
      // it counts as 0.5 present and 0.5 leave (paid).
      // Unapproved half-days will be explicitly tracked and subtracted from total paid days.
      const approvedHalfDaysCount = Math.min(record.halfDays || 0, approvedHalfDaysCountByEmployee[empId] || 0);
      const unapprovedHalfDaysCount = Math.max(0, (record.halfDays || 0) - approvedHalfDaysCount);

      const absent = record.absentDays || 0;
      const halfDays = unapprovedHalfDaysCount;
      const leave = (record.leaveDays || 0) + approvedHalfDaysCount * 0.5;
      const lwpDays = lwpDaysByEmployee[empId] || 0;

      const workingDays = present + absent + (halfDays * 0.5) + leave + mco;
      const paidDays = totalDays - absent - (halfDays * 0.5) - lwpDays;
      
      const attendancePercentage = workingDays > 0 
        ? (((present + mco) / workingDays) * 100).toFixed(2) 
        : "0.00";
        
      return {
        ...record,
        employeeName: formatEmpName(record.firstName, record.lastName),
        totalDays,
        workingDays,
        present,
        absent,
        halfDays,
        leave,
        weeklyOff,
        holiday,
        paidDays,
        lwpDays,
        overtimeHours: Number((record.overtimeHours || 0).toFixed(2)),
        attendancePercentage: `${attendancePercentage}%`
      };
    });
  }

  async getPunchStateReport(filter: Record<string, any>, startDate: string | Date, endDate: string | Date) {
    const startStr = startDate instanceof Date ? startDate.toISOString().split("T")[0] : String(startDate);
    const endStr = endDate instanceof Date ? endDate.toISOString().split("T")[0] : String(endDate);

    const start = new Date(`${startStr}T00:00:00.000+05:30`);
    const end = new Date(`${endStr}T23:59:59.999+05:30`);

    const query: Record<string, any> = {
      ...filter,
      date: { $gte: start, $lte: end },
    };

    const attendances = await Attendance.find(query)
      .populate({
        path: "employee",
        select: "firstName lastName employeeId branch",
        match: { isDeleted: { $in: [true, false] } },
        populate: {
          path: "branch",
          select: "name",
        }
      })
      .populate("branch", "name")
      .sort({ date: -1, employeeCode: 1 })
      .lean();

    return attendances.map((att: any) => {
      const punches = att.punches || [];
      // Sort punches by time ascending
      const sortedPunches = [...punches].sort((a: any, b: any) => {
        return new Date(a.time).getTime() - new Date(b.time).getTime();
      });

      // Map punches to a clean ISO/UTC Date string format
      const punchTimes = sortedPunches.map((p: any) => p.time);

      return {
        _id: att._id,
        employeeId: att.employeeCode || att.employee?.employeeId || "-",
        employeeName: att.employeeName || formatEmpName(att.employee?.firstName, att.employee?.lastName),
        branchName: att.branch?.name || att.employee?.branch?.name || "-",
        date: att.date,
        punches: punchTimes,
      };
    });
  }

  async getMusterRollReport(
    tenantId: string | mongoose.Types.ObjectId | undefined,
    branchId: string | mongoose.Types.ObjectId | undefined,
    month: number, // 1-12
    year: number
  ) {
    const timeZone = getDefaultTimeZone();
    const totalDays = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const start = zonedWallTimeToUtc(year, month, 1, 0, 0, 0, 0, timeZone);
    const end = zonedWallTimeToUtc(year, month, totalDays, 23, 59, 59, 999, timeZone);

    const empFilter: Record<string, any> = {
      isActive: true,
      isOfferAccepted: true,
      isDeleted: { $ne: true }
    };

    if (tenantId) {
      empFilter.company = new mongoose.Types.ObjectId(tenantId.toString());
    }
    if (branchId) {
      empFilter.branch = new mongoose.Types.ObjectId(branchId.toString());
    }

    const employees = await Employee.find(empFilter)
      .populate("department", "name")
      .populate("designation", "name")
      .sort({ employeeId: 1 })
      .lean();

    const employeeIds = employees.map(emp => emp._id);

    const attendances = await Attendance.find({
      employee: { $in: employeeIds },
      date: { $gte: start, $lte: end }
    }).lean();

    // Fetch approved leaves in this range to get specific leave type codes/names
    const approvedLeaves = await Leave.find({
      employee: { $in: employeeIds },
      status: "Approved",
      startDate: { $lte: end },
      endDate: { $gte: start }
    }).populate("leaveType", "code name").lean();

    const approvedLeavesByEmployee: Record<string, Array<{ startKey: string; endKey: string; code: string; name: string }>> = {};

    approvedLeaves.forEach(leave => {
      const empIdStr = leave.employee.toString();
      if (!approvedLeavesByEmployee[empIdStr]) {
        approvedLeavesByEmployee[empIdStr] = [];
      }
      const code = (leave.leaveType as any)?.code || "L";
      const name = (leave.leaveType as any)?.name || leave.leaveTypeName || "Leave";
      approvedLeavesByEmployee[empIdStr].push({
        startKey: getZonedDateParts(new Date(leave.startDate), timeZone).dateKey,
        endKey: getZonedDateParts(new Date(leave.endDate), timeZone).dateKey,
        code,
        name
      });
    });

    const attendanceMap: Record<string, Record<number, string>> = {};

    employees.forEach(emp => {
      attendanceMap[emp._id.toString()] = {};
    });

    attendances.forEach(att => {
      const empIdStr = att.employee.toString();
      if (attendanceMap[empIdStr]) {
        const { year: attYear, month: attMonth, day, dateKey } = getZonedDateParts(
          new Date(att.date),
          timeZone
        );
        if (attYear !== year || attMonth !== month || day < 1 || day > totalDays) {
          return;
        }
        
        let displayStatus = "-";
        const status = att.status as string;

        if (status === "Present" || status === "Late") {
          displayStatus = "P";
        } else if (status === "Absent") {
          displayStatus = "A";
        } else if (status === "Week-Off" || status === "Weekly Off") {
          displayStatus = "OFF";
        } else if (status === "MCO") {
          displayStatus = "C.OFF";
        } else if (status === "On-Leave") {
          const empLeaves = approvedLeavesByEmployee[empIdStr] || [];
          const matchedLeave = empLeaves.find(
            l => dateKey >= l.startKey && dateKey <= l.endKey
          );
          if (matchedLeave) {
            displayStatus = `L:${matchedLeave.code}:${matchedLeave.name}`;
          } else {
            displayStatus = "L";
          }
        } else if (status === "Half-Day") {
          displayStatus = "HD";
        } else if (status === "Holiday") {
          displayStatus = "H";
        }
        
        attendanceMap[empIdStr][day] = displayStatus;
      }
    });

    return employees.map((emp, idx) => {
      const dailyStatus: string[] = [];
      for (let day = 1; day <= totalDays; day++) {
        dailyStatus.push(attendanceMap[emp._id.toString()][day] || "-");
      }

      return {
        sNo: idx + 1,
        employeeId: emp.employeeId || "-",
        name: formatEmpName(emp.firstName, emp.lastName),
        department: (emp.department as any)?.name || "-",
        designation: (emp.designation as any)?.name || "-",
        dailyStatus
      };
    });
  }
}

export const reportsService = new ReportsService();
