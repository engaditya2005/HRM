import cron from "node-cron";
import { CacheService } from "../cache/cache.service";
import { AttendanceJob } from "./attendance.job";
import { logger } from "../utils/logger.util";
import { PayrollService } from "../../app/modules/payroll/payroll.service";

interface ScheduledJob {
  name: string;
  schedule: string;
  handler: () => Promise<void>;
  task?: import("node-cron").ScheduledTask;
}

export class JobScheduler {
  private jobs: ScheduledJob[] = [];

  constructor(private readonly cache: CacheService) {
    this.registerJobs();
  }

  private registerJobs(): void {
    const attendanceJob = new AttendanceJob(this.cache);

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
      {
        name: "compliance-filing-reminders",
        schedule: "0 9 5,10,14 * *", // 9:00 AM on the 5th, 10th, and 14th of every month
        handler: () => PayrollService.sendFilingReminders(),
      },
    ];
  }

  startAll(): void {
    for (const job of this.jobs) {
      if (!cron.validate(job.schedule)) {
        logger.error(
          { jobName: job.name, schedule: job.schedule },
          "Invalid cron expression — job NOT started"
        );
        continue;
      }

      job.task = cron.schedule(
        job.schedule,
        async () => {
          const startTime = Date.now();
          logger.info({ jobName: job.name }, "Cron job started");

          try {
            await job.handler();
            logger.info(
              {
                jobName: job.name,
                duration: `${Date.now() - startTime}ms`,
              },
              "Cron job completed"
            );
          } catch (err) {
            logger.error(
              {
                err,
                jobName: job.name,
                duration: `${Date.now() - startTime}ms`,
              },
              "Cron job failed"
            );
          }
        },
        {
          timezone: "Asia/Kolkata",
        }
      );

      logger.info(
        { jobName: job.name, schedule: job.schedule },
        "Cron job registered"
      );
    }
  }

  stopAll(): void {
    for (const job of this.jobs) {
      if (job.task) {
        job.task.stop();
        logger.info({ jobName: job.name }, "Cron job stopped");
      }
    }
  }
}