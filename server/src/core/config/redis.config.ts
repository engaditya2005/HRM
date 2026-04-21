type RedisClientLike = {
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
};

export function createRedisClient(): RedisClientLike | null {
  // Placeholder scaffold; wire a real Redis client when enabled.
  return null;
}
