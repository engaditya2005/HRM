import { env } from "./config/env.config";
import { connectionManager } from "./database/connection.manager";
import { CacheService } from "./cache/cache.service";
import { createApp } from "./app";
import { registerAllEventHandlers } from "./events/handlers";
import { JobScheduler } from "./jobs/job.scheduler";
import { logger } from "./utils/logger.util";

if (!process.env.TZ) {
  process.env.TZ = process.env.APP_TIMEZONE || "Asia/Kolkata";
}

async function bootstrap(): Promise<void> {
  try {
    logger.info(
      { env: env.NODE_ENV, port: env.PORT },
      "Starting HRM API server..."
    );

    await connectionManager.connectPrimary();
    await connectionManager.connectReadReplica();

    const cache = new CacheService(
      env.REDIS_URL as string,
      300
    );
    await cache.connect();

    registerAllEventHandlers(cache);

    const scheduler = new JobScheduler(cache);
    scheduler.startAll();

    const app = createApp(cache);

    const server = app.listen(env.PORT, () => {
      logger.info(
        {
          port: env.PORT,
          env: env.NODE_ENV,
          pid: process.pid,
        },
        `🚀 HRM API server running on port ${env.PORT}`
      );
    });

    const gracefulShutdown = async (signal: string) => {
      logger.info({ signal }, "Received shutdown signal");

      server.close(async () => {
        logger.info("HTTP server closed");

        scheduler.stopAll();
        logger.info("Cron jobs stopped");

        await cache.disconnect();
        logger.info("Redis disconnected");

        await connectionManager.disconnectAll();
        logger.info("MongoDB disconnected");

        logger.info("Graceful shutdown complete");
        process.exit(0);
      });

      setTimeout(() => {
        logger.error("Forced shutdown after timeout");
        process.exit(1);
      }, 30000);
    };

    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));

    process.on("unhandledRejection", (reason: unknown) => {
      logger.fatal({ reason }, "Unhandled promise rejection");
      if (env.NODE_ENV === "production") {
        process.exit(1);
      }
    });

    process.on("uncaughtException", (error: Error) => {
      logger.fatal({ err: error }, "Uncaught exception");
      process.exit(1);
    });
  } catch (err) {
    logger.fatal({ err }, "Failed to start server");
    process.exit(1);
  }
}

bootstrap();