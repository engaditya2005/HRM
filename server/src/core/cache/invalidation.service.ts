import { CacheService } from "./cache.service";
import { CacheKeys } from "./cache.keys";
import { logger } from "../utils/logger.util";
import { Types } from "mongoose";

export class CacheInvalidationService {
  constructor(private readonly cache: CacheService) {}

  async invalidateTenant(tenantId: Types.ObjectId | string): Promise<void> {
    const pattern = CacheKeys.patterns.tenant(tenantId);
    const count = await this.cache.invalidatePattern(pattern);
    logger.info(
      { tenantId: tenantId.toString(), deletedKeys: count },
      "Tenant cache fully invalidated"
    );
  }

  async invalidateModule(
    tenantId: Types.ObjectId | string,
    module: string
  ): Promise<void> {
    const pattern = CacheKeys.patterns.module(tenantId, module);
    const count = await this.cache.invalidatePattern(pattern);
    logger.debug(
      { tenantId: tenantId.toString(), module, deletedKeys: count },
      "Module cache invalidated"
    );
  }

  async invalidateEmployee(
    tenantId: Types.ObjectId | string,
    employeeId: string
  ): Promise<void> {
    await Promise.all([
      this.cache.del(CacheKeys.employee.byId(tenantId, employeeId)),
      this.cache.del(CacheKeys.employee.count(tenantId)),
      this.invalidateModule(tenantId, "dashboard"),
    ]);
  }

  async invalidateAttendance(
    tenantId: Types.ObjectId | string,
    employeeId: string,
    date: string
  ): Promise<void> {
    const month = date.substring(0, 7);

    await Promise.all([
      this.cache.del(
        CacheKeys.attendance.daily(tenantId, employeeId, date)
      ),
      this.cache.del(
        CacheKeys.attendance.monthSummary(tenantId, employeeId, month)
      ),
      this.invalidateModule(tenantId, "dashboard"),
    ]);
  }

  async invalidateLeave(
    tenantId: Types.ObjectId | string,
    employeeId: string
  ): Promise<void> {
    await Promise.all([
      this.cache.del(CacheKeys.leave.balance(tenantId, employeeId)),
      this.cache.del(CacheKeys.leave.pending(tenantId)),
      this.invalidateModule(tenantId, "dashboard"),
    ]);
  }
}