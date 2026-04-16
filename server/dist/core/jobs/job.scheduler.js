"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.JobScheduler = void 0;
const node_cron_1 = __importDefault(require("node-cron"));
const attendance_job_1 = require("./attendance.job");
const logger_util_1 = require("../utils/logger.util");
class JobScheduler {
    constructor(cache) {
        this.cache = cache;
        this.jobs = [];
        this.registerJobs();
    }
    registerJobs() {
        const attendanceJob = new attendance_job_1.AttendanceJob(this.cache);
        this.jobs = [
            {
                name: "daily-attendance-auto-status",
                schedule: "0 12 * * *", // 12:00 PM every day
                handler: () => attendanceJob.processDaily(),
            },
            {
                name: "attendance-cache-warmup",
                schedule: "0 6 * * *", // 6:00 AM every day
                handler: () => attendanceJob.warmupCache(),
            },
        ];
    }
    startAll() {
        for (const job of this.jobs) {
            if (!node_cron_1.default.validate(job.schedule)) {
                logger_util_1.logger.error({ jobName: job.name, schedule: job.schedule }, "Invalid cron expression — job NOT started");
                continue;
            }
            job.task = node_cron_1.default.schedule(job.schedule, async () => {
                const startTime = Date.now();
                logger_util_1.logger.info({ jobName: job.name }, "Cron job started");
                try {
                    await job.handler();
                    logger_util_1.logger.info({
                        jobName: job.name,
                        duration: `${Date.now() - startTime}ms`,
                    }, "Cron job completed");
                }
                catch (err) {
                    logger_util_1.logger.error({
                        err,
                        jobName: job.name,
                        duration: `${Date.now() - startTime}ms`,
                    }, "Cron job failed");
                }
            }, {
                timezone: "Asia/Kolkata",
            });
            logger_util_1.logger.info({ jobName: job.name, schedule: job.schedule }, "Cron job registered");
        }
    }
    stopAll() {
        for (const job of this.jobs) {
            if (job.task) {
                job.task.stop();
                logger_util_1.logger.info({ jobName: job.name }, "Cron job stopped");
            }
        }
    }
}
exports.JobScheduler = JobScheduler;
