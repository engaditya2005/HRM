
import { env } from "./env.config";
import mongoose from "mongoose";
import { logger } from "../utils/logger.util";

export async function connectDB(): Promise<typeof mongoose> {
  try {
    const conn = await mongoose.connect(env.DATABASE_URL, {
      maxPoolSize: env.NODE_ENV === "production" ? 50 : 10,
      minPoolSize: env.NODE_ENV === "production" ? 10 : 2,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      retryWrites: true,
      w: "majority",
      autoIndex: env.NODE_ENV !== "production",
    });

    logger.info(
      {
        host: conn.connection.host,
        name: conn.connection.name,
      },
      "MongoDB connected"
    );

    return conn;
  } catch (err) {
    logger.fatal({ err }, "MongoDB connection failed");
    process.exit(1);
  }
}

export function getConnectionString(): string {
  return env.DATABASE_URL;
}

export default connectDB; 