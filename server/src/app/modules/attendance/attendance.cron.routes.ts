import { Router } from "express";
import { verifyToken, authorizeRoles } from "../../middleware/jwtAuth.middleware";
import { runAttendanceCheck } from "../../jobs/attendance.cron";
import { catchAsync } from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import httpStatus from "http-status";

const router = Router();

router.use(verifyToken);

/**
 * GET /api/attendance/cron/trigger?daysAgo=1
 * POST /api/attendance/cron/trigger?daysAgo=1
 * Manually trigger the attendance absence cron job.
 * daysAgo: 1 = yesterday (default), 0 = today
 */
const cronTriggerHandler = catchAsync(async (req, res) => {
  const daysAgo = req.query.daysAgo !== undefined ? Number(req.query.daysAgo) : 1;
  const result = await runAttendanceCheck(daysAgo);
  sendResponse(res, {
    statusCode: httpStatus.OK,
    success: true,
    message: `Attendance cron triggered. ${result.markedCount} absent records created.`,
    data: result,
  });
});

router.get("/cron/trigger", authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"), cronTriggerHandler);
router.post("/cron/trigger", authorizeRoles("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"), cronTriggerHandler);

export default router;
