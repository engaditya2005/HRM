import { CacheService } from "../../cache/cache.service";
import { registerLeaveEventHandlers } from "./leave.handler";
import { registerAttendanceEventHandlers } from "./attendance.handler";
import { registerPayrollEventHandlers } from "./payroll.handler";
import { registerCacheEventHandlers } from "./cache.handler";
import { logger } from "../../utils/logger.util";

export function registerAllEventHandlers(cache: CacheService): void {
  registerLeaveEventHandlers(cache);
  registerAttendanceEventHandlers(cache);
  registerPayrollEventHandlers(cache);
  registerCacheEventHandlers(cache);

  logger.info("All event handlers registered");
}