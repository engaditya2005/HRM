"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerCacheEventHandlers = registerCacheEventHandlers;
const event_bus_1 = require("../event.bus");
const logger_util_1 = require("../../utils/logger.util");
const invalidation_service_1 = require("../../cache/invalidation.service");
function registerCacheEventHandlers(cache) {
    const invalidation = new invalidation_service_1.CacheInvalidationService(cache);
    event_bus_1.eventBus.on("cache:invalidate", async (payload) => {
        const count = await cache.invalidatePattern(payload.pattern);
        logger_util_1.logger.debug({ pattern: payload.pattern, reason: payload.reason, deletedKeys: count }, "Cache invalidated by event");
    });
    event_bus_1.eventBus.on("cache:invalidate-tenant", async (payload) => {
        await invalidation.invalidateModule(payload.tenantId, payload.module);
        logger_util_1.logger.debug({
            tenantId: payload.tenantId.toString(),
            module: payload.module,
        }, "Tenant cache invalidated by event");
    });
    logger_util_1.logger.info("Cache event handlers registered");
}
