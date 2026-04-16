import pino from "pino";
import { env } from "../config/env.config";

const prettyTransport =
  env.NODE_ENV === "development" && canUsePrettyTransport()
    ? {
        target: "pino-pretty",
        options: {
          colorize: true,
          translateTime: "SYS:standard",
          ignore: "pid,hostname",
        },
      }
    : undefined;

export const logger = pino({
  level: env.LOG_LEVEL,
  transport: prettyTransport,
  base: {
    service: "hrm-api",
    env: env.NODE_ENV,
  },
  serializers: {
    err: pino.stdSerializers.err,
    req: pino.stdSerializers.req,
    res: pino.stdSerializers.res,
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

function canUsePrettyTransport(): boolean {
  try {
    require.resolve("pino-pretty");
    return true;
  } catch {
    return false;
  }
}