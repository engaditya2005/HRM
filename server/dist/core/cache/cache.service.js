"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CacheService = void 0;
const ioredis_1 = __importDefault(require("ioredis"));
const logger_util_1 = require("../utils/logger.util");
class CacheService {
    constructor(redisUrl, defaultTTLSeconds = 300) {
        this.defaultTTL = defaultTTLSeconds;
        this.client = new ioredis_1.default(redisUrl, {
            maxRetriesPerRequest: 3,
            retryStrategy(times) {
                const delay = Math.min(times * 200, 2000);
                return delay;
            },
            lazyConnect: true,
        });
        this.client.on("error", (err) => {
            logger_util_1.logger.error({ err }, "Redis connection error");
        });
        this.client.on("connect", () => {
            logger_util_1.logger.info("Redis connected");
        });
    }
    async connect() {
        await this.client.connect();
    }
    async disconnect() {
        await this.client.quit();
    }
    async get(key) {
        try {
            const raw = await this.client.get(key);
            if (!raw)
                return null;
            return JSON.parse(raw);
        }
        catch (err) {
            logger_util_1.logger.warn({ err, key }, "Cache get failed — falling through");
            return null;
        }
    }
    async set(key, value, ttlSeconds) {
        try {
            const ttl = ttlSeconds !== null && ttlSeconds !== void 0 ? ttlSeconds : this.defaultTTL;
            await this.client.setex(key, ttl, JSON.stringify(value));
        }
        catch (err) {
            logger_util_1.logger.warn({ err, key }, "Cache set failed");
        }
    }
    async getOrSet(key, factory, ttlSeconds) {
        const cached = await this.get(key);
        if (cached !== null)
            return cached;
        const fresh = await factory();
        await this.set(key, fresh, ttlSeconds);
        return fresh;
    }
    async del(key) {
        try {
            await this.client.del(key);
        }
        catch (err) {
            logger_util_1.logger.warn({ err, key }, "Cache delete failed");
        }
    }
    async invalidatePattern(pattern) {
        let deletedCount = 0;
        let cursor = "0";
        try {
            do {
                const [nextCursor, keys] = await this.client.scan(cursor, "MATCH", pattern, "COUNT", 100);
                cursor = nextCursor;
                if (keys.length > 0) {
                    await this.client.del(...keys);
                    deletedCount += keys.length;
                }
            } while (cursor !== "0");
        }
        catch (err) {
            logger_util_1.logger.warn({ err, pattern }, "Cache pattern invalidation failed");
        }
        return deletedCount;
    }
    async ping() {
        try {
            const result = await this.client.ping();
            return result === "PONG";
        }
        catch {
            return false;
        }
    }
}
exports.CacheService = CacheService;
