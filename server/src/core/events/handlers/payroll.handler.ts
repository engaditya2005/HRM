import { eventBus } from "../event.bus";
import { CacheService } from "../../cache/cache.service";
import { logger } from "../../utils/logger.util";
import { CacheInvalidationService } from "../../cache/invalidation.service";

export function registerPayrollEventHandlers(cache: CacheService): void {
  const invalidation = new CacheInvalidationService(cache);

  eventBus.on("payroll:generated", async (payload) => {
    logger.info(
      {
        payrollId: payload.payrollId.toString(),
        month: payload.month,
        employeeCount: payload.employeeCount,
        totalAmount: payload.totalAmount,
      },
      "Processing payroll:generated event"
    );

    await invalidation.invalidateModule(payload.tenantId, "dashboard");
  });

  eventBus.on("payroll:paid", async (payload) => {
    logger.info(
      {
        employeeId: payload.employeeId.toString(),
        netSalary: payload.netSalary,
      },
      "Processing payroll:paid event"
    );

    await invalidation.invalidateModule(payload.tenantId, "dashboard");
  });

  logger.info("Payroll event handlers registered");
}