"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerAttendanceEventHandlers = registerAttendanceEventHandlers;
const event_bus_1 = require("../event.bus");
const logger_util_1 = require("../../utils/logger.util");
const invalidation_service_1 = require("../../cache/invalidation.service");
function registerAttendanceEventHandlers(cache) {
    const invalidation = new invalidation_service_1.CacheInvalidationService(cache);
    event_bus_1.eventBus.on("attendance:checked-in", async (payload) => {
        logger_util_1.logger.info({
            employeeId: payload.employeeId.toString(),
            isLate: payload.isLate,
            lateBy: payload.lateByMinutes,
        }, "Processing attendance:checked-in event");
        const today = new Date().toISOString().split("T")[0];
        await invalidation.invalidateAttendance(payload.tenantId, payload.employeeId.toString(), today);
    });
    event_bus_1.eventBus.on("attendance:checked-out", async (payload) => {
        logger_util_1.logger.info({
            employeeId: payload.employeeId.toString(),
            totalWorked: payload.totalWorkedMinutes,
            overtime: payload.overtimeMinutes,
        }, "Processing attendance:checked-out event");
        const today = new Date().toISOString().split("T")[0];
        await invalidation.invalidateAttendance(payload.tenantId, payload.employeeId.toString(), today);
    });
    event_bus_1.eventBus.on("attendance:regularized", async (payload) => {
        logger_util_1.logger.info({
            attendanceId: payload.attendanceId.toString(),
            regularizedBy: payload.regularizedBy.toString(),
        }, "Processing attendance:regularized event");
        await Promise.all([
            invalidation.invalidateModule(payload.tenantId, "attendance"),
            invalidation.invalidateModule(payload.tenantId, "dashboard"),
        ]);
    });
    logger_util_1.logger.info("Attendance event handlers registered");
}
