"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectionManager = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const env_config_1 = require("../config/env.config");
const logger_util_1 = require("../utils/logger.util");
class ConnectionManager {
    constructor() {
        this.primaryConnection = null;
        this.readConnection = null;
    }
    async connectPrimary() {
        if (this.primaryConnection)
            return this.primaryConnection;
        const options = {
            maxPoolSize: env_config_1.env.NODE_ENV === "production" ? 50 : 10,
            minPoolSize: env_config_1.env.NODE_ENV === "production" ? 10 : 2,
            maxIdleTimeMS: 30000,
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
            connectTimeoutMS: 10000,
            retryWrites: true,
            retryReads: true,
            w: "majority",
            autoIndex: env_config_1.env.NODE_ENV !== "production",
            compressors: ["zlib"],
        };
        try {
            this.primaryConnection = await mongoose_1.default.connect(env_config_1.env.DATABASE_URL, options);
            logger_util_1.logger.info({
                host: mongoose_1.default.connection.host,
                name: mongoose_1.default.connection.name,
                poolSize: options.maxPoolSize,
            }, "MongoDB primary connected");
            this.setupEventHandlers(mongoose_1.default.connection, "primary");
            return this.primaryConnection;
        }
        catch (err) {
            logger_util_1.logger.fatal({ err }, "Failed to connect to MongoDB primary");
            process.exit(1);
        }
    }
    async connectReadReplica() {
        if (!env_config_1.env.DATABASE_READ_URL) {
            logger_util_1.logger.info("No read replica configured — using primary for all reads");
            return null;
        }
        if (this.readConnection)
            return this.readConnection;
        try {
            this.readConnection = mongoose_1.default.createConnection(env_config_1.env.DATABASE_READ_URL, {
                maxPoolSize: env_config_1.env.NODE_ENV === "production" ? 30 : 5,
                minPoolSize: 2,
                readPreference: "secondaryPreferred",
                retryReads: true,
            });
            await this.readConnection.asPromise();
            logger_util_1.logger.info("MongoDB read replica connected");
            this.setupEventHandlers(this.readConnection, "read-replica");
            return this.readConnection;
        }
        catch (err) {
            logger_util_1.logger.warn({ err }, "Failed to connect read replica — falling back to primary");
            return null;
        }
    }
    async disconnectAll() {
        const promises = [];
        if (this.primaryConnection) {
            promises.push(mongoose_1.default.disconnect());
        }
        if (this.readConnection) {
            promises.push(this.readConnection.close());
        }
        await Promise.all(promises);
        logger_util_1.logger.info("All MongoDB connections closed");
    }
    getReadConnection() {
        return this.readConnection || mongoose_1.default.connection;
    }
    setupEventHandlers(conn, label) {
        conn.on("disconnected", () => {
            logger_util_1.logger.warn(`MongoDB ${label} disconnected`);
        });
        conn.on("reconnected", () => {
            logger_util_1.logger.info(`MongoDB ${label} reconnected`);
        });
        conn.on("error", (err) => {
            logger_util_1.logger.error({ err }, `MongoDB ${label} error`);
        });
    }
}
exports.connectionManager = new ConnectionManager();
