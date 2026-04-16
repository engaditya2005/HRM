"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerPayrollEventHandlers = registerPayrollEventHandlers;
const event_bus_1 = require("../event.bus");
const logger_util_1 = require("../../utils/logger.util");
const invalidation_service_1 = require("../../cache/invalidation.service");
function registerPayrollEventHandlers(cache) {
    const invalidation = new invalidation_service_1.CacheInvalidationService(cache);
    event_bus_1.eventBus.on("payroll:generated", async (payload) => {
        logger_util_1.logger.info({
            payrollId: payload.payrollId.toString(),
            month: payload.month,
            employeeCount: payload.employeeCount,
            totalAmount: payload.totalAmount,
        }, "Processing payroll:generated event");
        await invalidation.invalidateModule(payload.tenantId, "dashboard");
    });
    event_bus_1.eventBus.on("payroll:paid", async (payload) => {
        logger_util_1.logger.info({
            employeeId: payload.employeeId.toString(),
            netSalary: payload.netSalary,
        }, "Processing payroll:paid event");
        await invalidation.invalidateModule(payload.tenantId, "dashboard");
    });
    logger_util_1.logger.info("Payroll event handlers registered");
}
