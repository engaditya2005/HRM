"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const env_config_1 = require("./config/env.config");
const connection_manager_1 = require("./database/connection.manager");
const cache_service_1 = require("./cache/cache.service");
const app_1 = require("./app");
const handlers_1 = require("./events/handlers");
const job_scheduler_1 = require("./jobs/job.scheduler");
const logger_util_1 = require("./utils/logger.util");
async function bootstrap() {
    try {
        logger_util_1.logger.info({ env: env_config_1.env.NODE_ENV, port: env_config_1.env.PORT }, "Starting HRM API server...");
        await connection_manager_1.connectionManager.connectPrimary();
        await connection_manager_1.connectionManager.connectReadReplica();
        const cache = new cache_service_1.CacheService(env_config_1.env.REDIS_URL, 300);
        await cache.connect();
        (0, handlers_1.registerAllEventHandlers)(cache);
        const scheduler = new job_scheduler_1.JobScheduler(cache);
        scheduler.startAll();
        const app = (0, app_1.createApp)(cache);
        const server = app.listen(env_config_1.env.PORT, () => {
            logger_util_1.logger.info({
                port: env_config_1.env.PORT,
                env: env_config_1.env.NODE_ENV,
                pid: process.pid,
            }, `🚀 HRM API server running on port ${env_config_1.env.PORT}`);
        });
        const gracefulShutdown = async (signal) => {
            logger_util_1.logger.info({ signal }, "Received shutdown signal");
            server.close(async () => {
                logger_util_1.logger.info("HTTP server closed");
                scheduler.stopAll();
                logger_util_1.logger.info("Cron jobs stopped");
                await cache.disconnect();
                logger_util_1.logger.info("Redis disconnected");
                await connection_manager_1.connectionManager.disconnectAll();
                logger_util_1.logger.info("MongoDB disconnected");
                logger_util_1.logger.info("Graceful shutdown complete");
                process.exit(0);
            });
            setTimeout(() => {
                logger_util_1.logger.error("Forced shutdown after timeout");
                process.exit(1);
            }, 30000);
        };
        process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
        process.on("SIGINT", () => gracefulShutdown("SIGINT"));
        process.on("unhandledRejection", (reason) => {
            logger_util_1.logger.fatal({ reason }, "Unhandled promise rejection");
            if (env_config_1.env.NODE_ENV === "production") {
                process.exit(1);
            }
        });
        process.on("uncaughtException", (error) => {
            logger_util_1.logger.fatal({ err: error }, "Uncaught exception");
            process.exit(1);
        });
    }
    catch (err) {
        logger_util_1.logger.fatal({ err }, "Failed to start server");
        process.exit(1);
    }
}
bootstrap();
