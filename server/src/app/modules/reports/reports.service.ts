import mongoose from "mongoose";
import Attendance from "../attendence/attendance.model";

export class ReportsService {
  async getAttendanceReport(tenantId: string | mongoose.Types.ObjectId | undefined, startDate: string | Date, endDate: string | Date) {
    const start = new Date(startDate);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setUTCHours(23, 59, 59, 999);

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
          totalWorkingDays: { $sum: 1 },
          presentDays: {
            $sum: {
              $cond: [{ $in: ["$status", ["Present", "Half-Day", "Late"]] }, 1, 0]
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
          overtimeHours: { $sum: "$overtimeHours" },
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
          totalWorkingDays: 1,
          presentDays: 1,
          absentDays: 1,
          leaveDays: 1,
          lateCount: 1,
          mcoCount: 1,
          overtimeHours: 1,
        }
      },
      { $sort: { employeeId: 1 } }
    ]);

    return attendances.map(record => {
      const attendancePercentage = record.totalWorkingDays > 0 
        ? ((record.presentDays / record.totalWorkingDays) * 100).toFixed(2) 
        : "0.00";
        
      return {
        ...record,
        employeeName: `${record.firstName || 'Unknown'} ${record.lastName || ''}`.trim(),
        attendancePercentage: `${attendancePercentage}%`
      };
    });
  }

  async getPunchStateReport(filter: Record<string, any>, startDate: string | Date, endDate: string | Date) {
    const start = new Date(startDate);
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setUTCHours(23, 59, 59, 999);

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
        employeeName: att.employeeName || `${att.employee?.firstName || ""} ${att.employee?.lastName || ""}`.trim() || "Unknown",
        branchName: att.branch?.name || att.employee?.branch?.name || "-",
        date: att.date,
        punches: punchTimes,
      };
    });
  }
}

export const reportsService = new ReportsService();
