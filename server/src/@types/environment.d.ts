declare global {
  namespace NodeJS {
    interface ProcessEnv {
      NODE_ENV: "development" | "staging" | "production" | "test";
      PORT: string;
      DATABASE_URL: string;
      DATABASE_READ_URL?: string;
      REDIS_URL: string;
      JWT_SECRET: string;
      JWT_REFRESH_SECRET: string;
      JWT_ACCESS_EXPIRY: string;
      JWT_REFRESH_EXPIRY: string;
      CORS_ORIGINS: string;
      LOG_LEVEL: string;
      RATE_LIMIT_WINDOW_MS: string;
      RATE_LIMIT_MAX: string;
    }
  }
}

export {}; 