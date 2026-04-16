"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CacheKeys = void 0;
exports.CacheKeys = {
    user: {
        byId: (tenantId, userId) => `hrm:${tenantId}:user:${userId}`,
        byEmail: (email) => `hrm:global:user:email:${email}`,
        listByTenant: (tenantId) => `hrm:${tenantId}:users:list`,
    },
    employee: {
        byId: (tenantId, empId) => `hrm:${tenantId}:employee:${empId}`,
        listByBranch: (tenantId, branchId) => `hrm:${tenantId}:branch:${branchId}:employees`,
        count: (tenantId) => `hrm:${tenantId}:employees:count`,
    },
    attendance: {
        daily: (tenantId, empId, date) => `hrm:${tenantId}:attendance:${empId}:${date}`,
        monthSummary: (tenantId, empId, month) => `hrm:${tenantId}:attendance:summary:${empId}:${month}`,
    },
    leave: {
        balance: (tenantId, empId) => `hrm:${tenantId}:leave:balance:${empId}`,
        pending: (tenantId) => `hrm:${tenantId}:leaves:pending`,
    },
    roster: {
        byEmployee: (tenantId, empId, weekStart) => `hrm:${tenantId}:roster:${empId}:${weekStart}`,
        byBranch: (tenantId, branchId, date) => `hrm:${tenantId}:roster:branch:${branchId}:${date}`,
    },
    dashboard: {
        admin: (tenantId) => `hrm:${tenantId}:dashboard:admin`,
        branch: (tenantId, branchId) => `hrm:${tenantId}:dashboard:branch:${branchId}`,
        employee: (tenantId, empId) => `hrm:${tenantId}:dashboard:employee:${empId}`,
    },
    patterns: {
        tenant: (tenantId) => `hrm:${tenantId}:*`,
        module: (tenantId, module) => `hrm:${tenantId}:${module}:*`,
    },
};
