"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logger = void 0;
const pino_1 = __importDefault(require("pino"));
const env_config_1 = require("../config/env.config");
const prettyTransport = env_config_1.env.NODE_ENV === "development" && canUsePrettyTransport()
    ? {
        target: "pino-pretty",
        options: {
            colorize: true,
            translateTime: "SYS:standard",
            ignore: "pid,hostname",
        },
    }
    : undefined;
exports.logger = (0, pino_1.default)({
    level: env_config_1.env.LOG_LEVEL,
    transport: prettyTransport,
    base: {
        service: "hrm-api",
        env: env_config_1.env.NODE_ENV,
    },
    serializers: {
        err: pino_1.default.stdSerializers.err,
        req: pino_1.default.stdSerializers.req,
        res: pino_1.default.stdSerializers.res,
    },
    redact: {
        paths: [
            "req.headers.authorization",
            "req.headers.cookie",
            "password",
            "refreshToken",
        ],
        censor: "[REDACTED]",
    },
});
function canUsePrettyTransport() {
    try {
        require.resolve("pino-pretty");
        return true;
    }
    catch {
        return false;
    }
}
