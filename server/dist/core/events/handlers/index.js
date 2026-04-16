"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerAllEventHandlers = registerAllEventHandlers;
const leave_handler_1 = require("./leave.handler");
const attendance_handler_1 = require("./attendance.handler");
const payroll_handler_1 = require("./payroll.handler");
const cache_handler_1 = require("./cache.handler");
const logger_util_1 = require("../../utils/logger.util");
function registerAllEventHandlers(cache) {
    (0, leave_handler_1.registerLeaveEventHandlers)(cache);
    (0, attendance_handler_1.registerAttendanceEventHandlers)(cache);
    (0, payroll_handler_1.registerPayrollEventHandlers)(cache);
    (0, cache_handler_1.registerCacheEventHandlers)(cache);
    logger_util_1.logger.info("All event handlers registered");
}
