import mongoose, { Connection } from "mongoose";
import { env } from "../config/env.config";
import { logger } from "../utils/logger.util";

class ConnectionManager {
  private primaryConnection: typeof mongoose | null = null;
  private readConnection: Connection | null = null;

  async connectPrimary(): Promise<typeof mongoose> {
    if (this.primaryConnection) return this.primaryConnection;

    const options: mongoose.ConnectOptions = {
      maxPoolSize: env.NODE_ENV === "production" ? 50 : 10,
      minPoolSize: env.NODE_ENV === "production" ? 10 : 2,
      maxIdleTimeMS: 30000,

      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      connectTimeoutMS: 10000,

      retryWrites: true,
      retryReads: true,
      w: "majority",

      autoIndex: env.NODE_ENV !== "production",
      compressors: ["zlib"],
    };

    try {
      this.primaryConnection = await mongoose.connect(
        env.DATABASE_URL,
        options
      );

      logger.info(
        {
          host: mongoose.connection.host,
          name: mongoose.connection.name,
          poolSize: options.maxPoolSize,
        },
        "MongoDB primary connected"
      );

      this.setupEventHandlers(mongoose.connection, "primary");

      return this.primaryConnection;
    } catch (err) {
      logger.fatal({ err }, "Failed to connect to MongoDB primary");
      process.exit(1);
    }
  }

  async connectReadReplica(): Promise<Connection | null> {
    if (!env.DATABASE_READ_URL) {
      logger.info("No read replica configured — using primary for all reads");
      return null;
    }

    if (this.readConnection) return this.readConnection;

    try {
      this.readConnection = mongoose.createConnection(env.DATABASE_READ_URL, {
        maxPoolSize: env.NODE_ENV === "production" ? 30 : 5,
        minPoolSize: 2,
        readPreference: "secondaryPreferred",
        retryReads: true,
      });

      await this.readConnection.asPromise();

      logger.info("MongoDB read replica connected");
      this.setupEventHandlers(this.readConnection, "read-replica");

      return this.readConnection;
    } catch (err) {
      logger.warn(
        { err },
        "Failed to connect read replica — falling back to primary"
      );
      return null;
    }
  }

  async disconnectAll(): Promise<void> {
    const promises: Promise<void>[] = [];

    if (this.primaryConnection) {
      promises.push(mongoose.disconnect());
    }
    if (this.readConnection) {
      promises.push(this.readConnection.close());
    }

    await Promise.all(promises);
    logger.info("All MongoDB connections closed");
  }

  getReadConnection(): Connection {
    return this.readConnection || mongoose.connection;
  }

  private setupEventHandlers(conn: Connection, label: string): void {
    conn.on("disconnected", () => {
      logger.warn(`MongoDB ${label} disconnected`);
    });
    conn.on("reconnected", () => {
      logger.info(`MongoDB ${label} reconnected`);
    });
    conn.on("error", (err) => {
      logger.error({ err }, `MongoDB ${label} error`);
    });
  }
}

export const connectionManager = new ConnectionManager();