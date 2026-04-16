"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CacheInvalidationService = void 0;
const cache_keys_1 = require("./cache.keys");
const logger_util_1 = require("../utils/logger.util");
class CacheInvalidationService {
    constructor(cache) {
        this.cache = cache;
    }
    async invalidateTenant(tenantId) {
        const pattern = cache_keys_1.CacheKeys.patterns.tenant(tenantId);
        const count = await this.cache.invalidatePattern(pattern);
        logger_util_1.logger.info({ tenantId: tenantId.toString(), deletedKeys: count }, "Tenant cache fully invalidated");
    }
    async invalidateModule(tenantId, module) {
        const pattern = cache_keys_1.CacheKeys.patterns.module(tenantId, module);
        const count = await this.cache.invalidatePattern(pattern);
        logger_util_1.logger.debug({ tenantId: tenantId.toString(), module, deletedKeys: count }, "Module cache invalidated");
    }
    async invalidateEmployee(tenantId, employeeId) {
        await Promise.all([
            this.cache.del(cache_keys_1.CacheKeys.employee.byId(tenantId, employeeId)),
            this.cache.del(cache_keys_1.CacheKeys.employee.count(tenantId)),
            this.invalidateModule(tenantId, "dashboard"),
        ]);
    }
    async invalidateAttendance(tenantId, employeeId, date) {
        const month = date.substring(0, 7);
        await Promise.all([
            this.cache.del(cache_keys_1.CacheKeys.attendance.daily(tenantId, employeeId, date)),
            this.cache.del(cache_keys_1.CacheKeys.attendance.monthSummary(tenantId, employeeId, month)),
            this.invalidateModule(tenantId, "dashboard"),
        ]);
    }
    async invalidateLeave(tenantId, employeeId) {
        await Promise.all([
            this.cache.del(cache_keys_1.CacheKeys.leave.balance(tenantId, employeeId)),
            this.cache.del(cache_keys_1.CacheKeys.leave.pending(tenantId)),
            this.invalidateModule(tenantId, "dashboard"),
        ]);
    }
}
exports.CacheInvalidationService = CacheInvalidationService;
