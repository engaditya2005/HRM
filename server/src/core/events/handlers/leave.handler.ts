import { eventBus } from "../event.bus";
import { CacheService } from "../../cache/cache.service";
import { logger } from "../../utils/logger.util";
import { CacheInvalidationService } from "../../cache/invalidation.service";

export function registerLeaveEventHandlers(cache: CacheService): void {
  const invalidation = new CacheInvalidationService(cache);

  eventBus.on("leave:approved", async (payload) => {
    logger.info(
      {
        leaveId: payload.leaveId.toString(),
        employeeId: payload.employeeId.toString(),
      },
      "Processing leave:approved event"
    );

    await invalidation.invalidateLeave(
      payload.tenantId,
      payload.employeeId.toString()
    );
    await invalidation.invalidateModule(payload.tenantId, "attendance");
  });

  eventBus.on("leave:cancelled", async (payload) => {
    logger.info(
      {
        leaveId: payload.leaveId.toString(),
        wasApproved: payload.wasApproved,
      },
      "Processing leave:cancelled event"
    );

    if (payload.wasApproved) {
      await invalidation.invalidateLeave(
        payload.tenantId,
        payload.employeeId.toString()
      );
      await invalidation.invalidateModule(payload.tenantId, "attendance");
      return;
    }

    await invalidation.invalidateModule(payload.tenantId, "dashboard");
  });

  logger.info("Leave event handlers registered");
}