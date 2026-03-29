"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
const attendance_cron_1 = require("../../jobs/attendance.cron");
const catchAsync_1 = require("../../utils/catchAsync");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const http_status_1 = __importDefault(require("http-status"));
const router = (0, express_1.Router)();
router.use(jwtAuth_middleware_1.verifyToken);
/**
 * GET /api/attendance/cron/trigger?daysAgo=1
 * POST /api/attendance/cron/trigger?daysAgo=1
 * Manually trigger the attendance absence cron job.
 * daysAgo: 1 = yesterday (default), 0 = today
 */
const cronTriggerHandler = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const daysAgo = req.query.daysAgo !== undefined ? Number(req.query.daysAgo) : 1;
    const result = await (0, attendance_cron_1.runAttendanceCheck)(daysAgo);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: `Attendance cron triggered. ${result.markedCount} absent records created.`,
        data: result,
    });
});
router.get("/cron/trigger", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"), cronTriggerHandler);
router.post("/cron/trigger", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"), cronTriggerHandler);
exports.default = router;
