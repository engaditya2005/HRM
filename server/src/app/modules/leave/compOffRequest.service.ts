import { Types } from "mongoose";
import { HttpStatusCode } from "axios";
import AppError from "../../errors/AppError";
import CompOffRequest from "./compOffRequest.model";
import LeaveType from "./leaveType.model";
import Employee from "../employee/employee.model";
import EmployeeLeaveBalance from "./employeeLeaveBalance.model";
import LeaveTransaction from "./leaveTransaction.model";
import Attendance from "../attendence/attendance.model";
import { ITenantContext } from "../../../shared/interfaces/tenant-context.interface";

export class CompOffRequestService {
  static async createRequest(ctx: ITenantContext, payload: { leaveType: string; workedDate: string; duration?: "Full-Day" | "Half-Day"; notes?: string }) {
    if (!ctx.userId) {
      throw new AppError(HttpStatusCode.Unauthorized, "Unauthorized", "User context is required");
    }

    // Find Employee associated with current user
    const employee = await Employee.findOne({ user: ctx.userId, isDeleted: false }).lean();
    if (!employee) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Employee profile not found");
    }

    const leaveType = await LeaveType.findOne({ _id: new Types.ObjectId(payload.leaveType), isCompOff: true, isDeleted: false });
    if (!leaveType) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Invalid leave type. The chosen leave type is not configured as a Comp-Off.");
    }

    const workedDate = new Date(payload.workedDate);
    if (isNaN(workedDate.getTime())) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Invalid date format");
    }

    // Set date bounds to search attendance for that specific day
    const startOfDay = new Date(workedDate);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(workedDate);
    endOfDay.setHours(23, 59, 59, 999);

    // Prevent duplicate request for the same date
    const existing = await CompOffRequest.findOne({
      employee: employee._id,
      workedDate: { $gte: startOfDay, $lte: endOfDay },
      status: { $in: ["Pending", "Approved"] },
    });

    if (existing) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "A pending or approved Comp-Off request already exists for this date.");
    }

    // Verify employee has attendance (Present/Late) on that day
    const attendance = await Attendance.findOne({
      employee: employee._id,
      date: { $gte: startOfDay, $lte: endOfDay },
    });

    if (!attendance || attendance.status === "Absent") {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "No active check-in or present record found on this date. You must work and punch in to claim Comp-Off."
      );
    }

    const request = await CompOffRequest.create({
      employee: employee._id,
      company: ctx.tenantId || employee.company,
      branch: employee.branch || undefined,
      leaveType: leaveType._id,
      workedDate,
      duration: payload.duration || "Full-Day",
      notes: payload.notes,
      status: "Pending",
    });

    return request;
  }

  static async listRequests(ctx: ITenantContext, query: { employeeId?: string; status?: string }) {
    const filter: Record<string, any> = {};

    if (ctx.tenantId) {
      filter.company = ctx.tenantId;
    }

    // If roles are Employee, restrict to their requests
    if (ctx.role === "EMPLOYEE") {
      const employee = await Employee.findOne({ user: ctx.userId, isDeleted: false }).lean();
      if (!employee) {
        return [];
      }
      filter.employee = employee._id;
    } else if (query.employeeId) {
      filter.employee = new Types.ObjectId(query.employeeId);
    }

    if (query.status) {
      filter.status = query.status;
    }

    const requests = await CompOffRequest.find(filter)
      .populate("employee", "firstName lastName employeeId")
      .populate("leaveType", "name code")
      .populate("approvedBy", "name email")
      .sort({ createdAt: -1 })
      .lean();

    return requests;
  }

  static async updateStatus(
    ctx: ITenantContext,
    requestId: string,
    payload: { status: "Approved" | "Rejected"; rejectionReason?: string }
  ) {
    if (!["Approved", "Rejected"].includes(payload.status)) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Invalid status update");
    }

    const filter: any = { _id: new Types.ObjectId(requestId) };
    if (ctx.tenantId) {
      filter.company = ctx.tenantId;
    }

    const request = await CompOffRequest.findOne(filter);
    if (!request) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Comp-Off request not found");
    }

    if (request.status !== "Pending") {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", `Request is already ${request.status}`);
    }

    if (payload.status === "Rejected" && (!payload.rejectionReason || payload.rejectionReason.trim().length < 5)) {
      throw new AppError(HttpStatusCode.BadRequest, "Request Failed", "Rejection reason must be at least 5 characters");
    }

    if (payload.status === "Approved") {
      const leaveType = await LeaveType.findOne({ _id: request.leaveType, isDeleted: false });
      const expiryDays = leaveType?.compOffExpiryDays ?? 60;

      const year = request.workedDate.getFullYear();
      
      // Credit Leave Balance
      const creditAmount = request.duration === "Half-Day" ? 0.5 : 1.0;

      const balance = await EmployeeLeaveBalance.findOneAndUpdate(
        {
          employee: request.employee,
          leaveType: request.leaveType,
          year,
        },
        {
          $inc: {
            totalLeaves: creditAmount,
            remainingLeaves: creditAmount,
          },
          $setOnInsert: {
            company: request.company,
            branch: request.branch || undefined,
            usedLeaves: 0,
          },
        },
        { upsert: true, new: true }
      );

      const approvedAt = new Date();
      const expiryDate = new Date(approvedAt);
      expiryDate.setDate(expiryDate.getDate() + expiryDays);

      // Create transaction record
      await LeaveTransaction.create({
        employee: request.employee,
        company: request.company,
        branch: request.branch,
        leaveType: request.leaveType,
        transactionType: "Credit",
        amount: creditAmount,
        balanceAfter: balance.remainingLeaves,
        description: `Comp-Off credited for working on ${request.workedDate.toLocaleDateString()}`,
        date: new Date(),
        createdBy: ctx.userId,
      });

      request.status = "Approved";
      request.approvedBy = new Types.ObjectId(ctx.userId);
      request.approvedAt = approvedAt;
      request.expiryDate = expiryDate;
    } else {
      request.status = "Rejected";
      request.rejectionReason = payload.rejectionReason;
    }

    await request.save();
    return request;
  }
}
