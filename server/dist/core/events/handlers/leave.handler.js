"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerLeaveEventHandlers = registerLeaveEventHandlers;
const event_bus_1 = require("../event.bus");
const logger_util_1 = require("../../utils/logger.util");
const invalidation_service_1 = require("../../cache/invalidation.service");
function registerLeaveEventHandlers(cache) {
    const invalidation = new invalidation_service_1.CacheInvalidationService(cache);
    event_bus_1.eventBus.on("leave:approved", async (payload) => {
        logger_util_1.logger.info({
            leaveId: payload.leaveId.toString(),
            employeeId: payload.employeeId.toString(),
        }, "Processing leave:approved event");
        await invalidation.invalidateLeave(payload.tenantId, payload.employeeId.toString());
        await invalidation.invalidateModule(payload.tenantId, "attendance");
    });
    event_bus_1.eventBus.on("leave:cancelled", async (payload) => {
        logger_util_1.logger.info({
            leaveId: payload.leaveId.toString(),
            wasApproved: payload.wasApproved,
        }, "Processing leave:cancelled event");
        if (payload.wasApproved) {
            await invalidation.invalidateLeave(payload.tenantId, payload.employeeId.toString());
            await invalidation.invalidateModule(payload.tenantId, "attendance");
            return;
        }
        await invalidation.invalidateModule(payload.tenantId, "dashboard");
    });
    logger_util_1.logger.info("Leave event handlers registered");
}
