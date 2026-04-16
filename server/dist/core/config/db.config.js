"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectDB = connectDB;
exports.getConnectionString = getConnectionString;
const env_config_1 = require("./env.config");
const mongoose_1 = __importDefault(require("mongoose"));
const logger_util_1 = require("../utils/logger.util");
async function connectDB() {
    try {
        const conn = await mongoose_1.default.connect(env_config_1.env.DATABASE_URL, {
            maxPoolSize: env_config_1.env.NODE_ENV === "production" ? 50 : 10,
            minPoolSize: env_config_1.env.NODE_ENV === "production" ? 10 : 2,
            serverSelectionTimeoutMS: 5000,
            socketTimeoutMS: 45000,
            retryWrites: true,
            w: "majority",
            autoIndex: env_config_1.env.NODE_ENV !== "production",
        });
        logger_util_1.logger.info({
            host: conn.connection.host,
            name: conn.connection.name,
        }, "MongoDB connected");
        return conn;
    }
    catch (err) {
        logger_util_1.logger.fatal({ err }, "MongoDB connection failed");
        process.exit(1);
    }
}
function getConnectionString() {
    return env_config_1.env.DATABASE_URL;
}
exports.default = connectDB;
