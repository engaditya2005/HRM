import type { AuthTokens } from "../../types/types";

const ACCESS_TOKEN_KEY = "accessToken";
const REFRESH_TOKEN_KEY = "refreshToken";
const ORIGINAL_ACCESS_TOKEN_KEY = "originalAccessToken";
const ORIGINAL_REFRESH_TOKEN_KEY = "originalRefreshToken";

const readStorageValue = (key: string): string | null => {
  return sessionStorage.getItem(key) ?? localStorage.getItem(key);
};

const writeStorageValue = (key: string, value: string): void => {
  sessionStorage.setItem(key, value);
  localStorage.setItem(key, value);
};

const removeStorageValue = (key: string): void => {
  sessionStorage.removeItem(key);
  localStorage.removeItem(key);
};

export const tokenStorage = {
  getAccessToken(): string | null {
    return readStorageValue(ACCESS_TOKEN_KEY);
  },

  getRefreshToken(): string | null {
    return readStorageValue(REFRESH_TOKEN_KEY);
  },

  hasAnyToken(): boolean {
    return Boolean(this.getAccessToken() || this.getRefreshToken());
  },

  setTokens(tokens: AuthTokens): void {
    if (tokens.accessToken) {
      writeStorageValue(ACCESS_TOKEN_KEY, tokens.accessToken);
    }
    if (tokens.refreshToken) {
      writeStorageValue(REFRESH_TOKEN_KEY, tokens.refreshToken);
    } else {
      removeStorageValue(REFRESH_TOKEN_KEY);
    }
  },

  clearTokens(): void {
    removeStorageValue(ACCESS_TOKEN_KEY);
    removeStorageValue(REFRESH_TOKEN_KEY);
  },

  saveOriginalTokensForSwitch(): void {
    const currentAccess = this.getAccessToken() ?? "";
    const currentRefresh = this.getRefreshToken() ?? "";
    writeStorageValue(ORIGINAL_ACCESS_TOKEN_KEY, currentAccess);
    writeStorageValue(ORIGINAL_REFRESH_TOKEN_KEY, currentRefresh);
  },

  restoreOriginalTokensAfterSwitch(): { accessToken: string | null; refreshToken: string | null } {
    const accessToken = readStorageValue(ORIGINAL_ACCESS_TOKEN_KEY);
    const refreshToken = readStorageValue(ORIGINAL_REFRESH_TOKEN_KEY);
    return { accessToken, refreshToken };
  },

  clearOriginalTokens(): void {
    removeStorageValue(ORIGINAL_ACCESS_TOKEN_KEY);
    removeStorageValue(ORIGINAL_REFRESH_TOKEN_KEY);
  },

  hasOriginalTokens(): boolean {
    return Boolean(
      readStorageValue(ORIGINAL_ACCESS_TOKEN_KEY) ||
        readStorageValue(ORIGINAL_REFRESH_TOKEN_KEY),
    );
  },
};
