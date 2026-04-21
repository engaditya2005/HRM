import { eventBus } from "../event.bus";
import { CacheService } from "../../cache/cache.service";
import { logger } from "../../utils/logger.util";
import { CacheInvalidationService } from "../../cache/invalidation.service";

export function registerCacheEventHandlers(cache: CacheService): void {
  const invalidation = new CacheInvalidationService(cache);

  eventBus.on("cache:invalidate", async (payload) => {
    const count = await cache.invalidatePattern(payload.pattern);
    logger.debug(
      { pattern: payload.pattern, reason: payload.reason, deletedKeys: count },
      "Cache invalidated by event"
    );
  });

  eventBus.on("cache:invalidate-tenant", async (payload) => {
    await invalidation.invalidateModule(payload.tenantId, payload.module);
    logger.debug(
      {
        tenantId: payload.tenantId.toString(),
        module: payload.module,
      },
      "Tenant cache invalidated by event"
    );
  });

  logger.info("Cache event handlers registered");
}