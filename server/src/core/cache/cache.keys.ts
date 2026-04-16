import { Types } from "mongoose";

export const CacheKeys = {
  user: {
    byId: (tenantId: Types.ObjectId | string, userId: string) =>
      `hrm:${tenantId}:user:${userId}`,
    byEmail: (email: string) => `hrm:global:user:email:${email}`,
    listByTenant: (tenantId: Types.ObjectId | string) =>
      `hrm:${tenantId}:users:list`,
  },

  employee: {
    byId: (tenantId: Types.ObjectId | string, empId: string) =>
      `hrm:${tenantId}:employee:${empId}`,
    listByBranch: (
      tenantId: Types.ObjectId | string,
      branchId: string
    ) => `hrm:${tenantId}:branch:${branchId}:employees`,
    count: (tenantId: Types.ObjectId | string) =>
      `hrm:${tenantId}:employees:count`,
  },

  attendance: {
    daily: (
      tenantId: Types.ObjectId | string,
      empId: string,
      date: string
    ) => `hrm:${tenantId}:attendance:${empId}:${date}`,
    monthSummary: (
      tenantId: Types.ObjectId | string,
      empId: string,
      month: string
    ) => `hrm:${tenantId}:attendance:summary:${empId}:${month}`,
  },

  leave: {
    balance: (tenantId: Types.ObjectId | string, empId: string) =>
      `hrm:${tenantId}:leave:balance:${empId}`,
    pending: (tenantId: Types.ObjectId | string) =>
      `hrm:${tenantId}:leaves:pending`,
  },

  roster: {
    byEmployee: (
      tenantId: Types.ObjectId | string,
      empId: string,
      weekStart: string
    ) => `hrm:${tenantId}:roster:${empId}:${weekStart}`,
    byBranch: (
      tenantId: Types.ObjectId | string,
      branchId: string,
      date: string
    ) => `hrm:${tenantId}:roster:branch:${branchId}:${date}`,
  },

  dashboard: {
    admin: (tenantId: Types.ObjectId | string) =>
      `hrm:${tenantId}:dashboard:admin`,
    branch: (tenantId: Types.ObjectId | string, branchId: string) =>
      `hrm:${tenantId}:dashboard:branch:${branchId}`,
    employee: (tenantId: Types.ObjectId | string, empId: string) =>
      `hrm:${tenantId}:dashboard:employee:${empId}`,
  },

  patterns: {
    tenant: (tenantId: Types.ObjectId | string) => `hrm:${tenantId}:*`,
    module: (tenantId: Types.ObjectId | string, module: string) =>
      `hrm:${tenantId}:${module}:*`,
  },
} as const;