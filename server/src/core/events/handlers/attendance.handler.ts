import { eventBus } from "../event.bus";
import { CacheService } from "../../cache/cache.service";
import { logger } from "../../utils/logger.util";
import { CacheInvalidationService } from "../../cache/invalidation.service";

export function registerAttendanceEventHandlers(cache: CacheService): void {
  const invalidation = new CacheInvalidationService(cache);

  eventBus.on("attendance:checked-in", async (payload) => {
    logger.info(
      {
        employeeId: payload.employeeId.toString(),
        isLate: payload.isLate,
        lateBy: payload.lateByMinutes,
      },
      "Processing attendance:checked-in event"
    );

    const today = new Date().toISOString().split("T")[0];
    await invalidation.invalidateAttendance(
      payload.tenantId,
      payload.employeeId.toString(),
      today
    );
  });

  eventBus.on("attendance:checked-out", async (payload) => {
    logger.info(
      {
        employeeId: payload.employeeId.toString(),
        totalWorked: payload.totalWorkedMinutes,
        overtime: payload.overtimeMinutes,
      },
      "Processing attendance:checked-out event"
    );

    const today = new Date().toISOString().split("T")[0];
    await invalidation.invalidateAttendance(
      payload.tenantId,
      payload.employeeId.toString(),
      today
    );
  });

  eventBus.on("attendance:regularized", async (payload) => {
    logger.info(
      {
        attendanceId: payload.attendanceId.toString(),
        regularizedBy: payload.regularizedBy.toString(),
      },
      "Processing attendance:regularized event"
    );

    await Promise.all([
      invalidation.invalidateModule(payload.tenantId, "attendance"),
      invalidation.invalidateModule(payload.tenantId, "dashboard"),
    ]);
  });

  logger.info("Attendance event handlers registered");
}