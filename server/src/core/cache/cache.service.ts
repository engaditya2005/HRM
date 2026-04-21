import Redis from "ioredis";
import { logger } from "../utils/logger.util";

export class CacheService {
  private client: Redis;
  private defaultTTL: number;

  constructor(redisUrl: string, defaultTTLSeconds: number = 300) {
    this.defaultTTL = defaultTTLSeconds;
    this.client = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      retryStrategy(times: number) {
        const delay = Math.min(times * 200, 2000);
        return delay;
      },
      lazyConnect: true,
    });

    this.client.on("error", (err) => {
      logger.error({ err }, "Redis connection error");
    });

    this.client.on("connect", () => {
      logger.info("Redis connected");
    });
  }

  async connect(): Promise<void> {
    await this.client.connect();
  }

  async disconnect(): Promise<void> {
    await this.client.quit();
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = await this.client.get(key);
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch (err) {
      logger.warn({ err, key }, "Cache get failed — falling through");
      return null;
    }
  }

  async set<T>(key: string, value: T, ttlSeconds?: number): Promise<void> {
    try {
      const ttl = ttlSeconds ?? this.defaultTTL;
      await this.client.setex(key, ttl, JSON.stringify(value));
    } catch (err) {   
      logger.warn({ err, key }, "Cache set failed");
    }
  }

  async getOrSet<T>(
    key: string,
    factory: () => Promise<T>,
    ttlSeconds?: number
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;

    const fresh = await factory();
    await this.set(key, fresh, ttlSeconds);
    return fresh;
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (err) {
      logger.warn({ err, key }, "Cache delete failed");
    }
  }

  async invalidatePattern(pattern: string): Promise<number> {
    let deletedCount = 0;
    let cursor = "0";

    try {
      do {
        const [nextCursor, keys] = await this.client.scan(
          cursor,
          "MATCH",
          pattern,
          "COUNT",
          100
        );
        cursor = nextCursor;

        if (keys.length > 0) {
          await this.client.del(...keys);
          deletedCount += keys.length;
        }
      } while (cursor !== "0");
    } catch (err) {
      logger.warn({ err, pattern }, "Cache pattern invalidation failed");
    }

    return deletedCount;
  }

  async ping(): Promise<boolean> {
    try {
      const result = await this.client.ping();
      return result === "PONG";
    } catch {
      return false;
    }
  }
}