import type { AuthTokens } from "../types/types";


export function parseAuthTokens(data: unknown): AuthTokens {
  if (!data || typeof data !== "object") return {};
  const d = data as Record<string, unknown>;
  const nested = d.tokens;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    const t = nested as Record<string, unknown>;
    return {
      accessToken:
        typeof t.accessToken === "string" ? t.accessToken : undefined,
      refreshToken:
        typeof t.refreshToken === "string" ? t.refreshToken : undefined,
    };
  }
  return {
    accessToken:
      typeof d.accessToken === "string" ? d.accessToken : undefined,
    refreshToken:
      typeof d.refreshToken === "string" ? d.refreshToken : undefined,
  };
}
