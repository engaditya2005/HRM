import { Types } from "mongoose";

export interface EventMap {
  "leave:approved": {
    leaveId: Types.ObjectId;
    employeeId: Types.ObjectId;
    tenantId: Types.ObjectId;
    leaveTypeId: Types.ObjectId;
    startDate: Date;
    endDate: Date;
    totalDays: number;
    approvedBy: Types.ObjectId;
  };

  "leave:cancelled": {
    leaveId: Types.ObjectId;
    employeeId: Types.ObjectId;
    tenantId: Types.ObjectId;
    leaveTypeId: Types.ObjectId;
    startDate: Date;
    endDate: Date;
    totalDays: number;
    cancelledBy: Types.ObjectId;
    wasApproved: boolean;
  };

  "leave:applied": {
    leaveId: Types.ObjectId;
    employeeId: Types.ObjectId;
    tenantId: Types.ObjectId;
    appliedBy: Types.ObjectId;
  };

  "attendance:checked-in": {
    attendanceId: Types.ObjectId;
    employeeId: Types.ObjectId;
    tenantId: Types.ObjectId;
    branchId: Types.ObjectId;
    checkInTime: Date;
    isLate: boolean;
    lateByMinutes: number;
  };

  "attendance:checked-out": {
    attendanceId: Types.ObjectId;
    employeeId: Types.ObjectId;
    tenantId: Types.ObjectId;
    checkOutTime: Date;
    totalWorkedMinutes: number;
    overtimeMinutes: number;
    isEarlyLeave: boolean;
  };

  "attendance:regularized": {
    attendanceId: Types.ObjectId;
    employeeId: Types.ObjectId;
    tenantId: Types.ObjectId;
    regularizedBy: Types.ObjectId;
    reason: string;
  };

  "employee:created": {
    employeeId: Types.ObjectId;
    tenantId: Types.ObjectId;
    branchId?: Types.ObjectId;
    employeeCode: string;
  };

  "employee:deactivated": {
    employeeId: Types.ObjectId;
    tenantId: Types.ObjectId;
    deactivatedBy: Types.ObjectId;
  };

  "payroll:generated": {
    payrollId: Types.ObjectId;
    tenantId: Types.ObjectId;
    month: string;
    employeeCount: number;
    totalAmount: number;
  };

  "payroll:paid": {
    payrollId: Types.ObjectId;
    tenantId: Types.ObjectId;
    employeeId: Types.ObjectId;
    netSalary: number;
  };

  "cache:invalidate": {
    pattern: string;
    reason: string;
  };

  "cache:invalidate-tenant": {
    tenantId: Types.ObjectId;
    module: string;
  };
}

export type EventName = keyof EventMap;