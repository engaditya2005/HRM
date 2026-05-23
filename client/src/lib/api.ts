import axios from 'axios';
import { API_ROUTES } from '../constants/routes';
import { tokenStorage } from '../components/utils/tokenStorage';
import { parseAuthTokens } from './parseAuthTokens';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

api.interceptors.request.use(
  (config) => {
    const token = tokenStorage.getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    if (config.method?.toLowerCase() === 'get') {
      config.headers['Cache-Control'] = 'no-cache';
      config.headers.Pragma = 'no-cache';
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let isRefreshing = false;
let failedQueue: Array<{ resolve: (token: string) => void; reject: (err: unknown) => void }> = [];

// Flag to prevent auto-logout during switch-back operations
let _isSwitchingBack = false;
export const setSwitchingBack = (val: boolean) => { _isSwitchingBack = val; };

function processQueue(error: unknown, token: string | null = null) {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token!);
    }
  });
  failedQueue = [];
}

function isAuthRequest(url?: string) {
  if (!url) return false;
  return (
    url.includes(API_ROUTES.AUTH.LOGIN) ||
    url.includes('/auth/register') ||
    url.includes(API_ROUTES.AUTH.REFRESH)
  );
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest?._retry) {
      if (isAuthRequest(originalRequest?.url)) {
        return Promise.reject(error);
      }
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = tokenStorage.getRefreshToken();
        if (!refreshToken) {
          throw new Error('Missing refresh token');
        }
        const response = await axios.post(
          `${API_BASE_URL}${API_ROUTES.AUTH.REFRESH}`,
          { refreshToken },
          { withCredentials: true }
        );

        const tokens = parseAuthTokens(response.data?.data);
        const accessToken = tokens.accessToken;
        if (!accessToken) {
          throw new Error('No access token in refresh response');
        }
        tokenStorage.setTokens(tokens);
        api.defaults.headers.common['Authorization'] = `Bearer ${accessToken}`;

        processQueue(null, accessToken);
        originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);

        // Do NOT force logout if we are in the middle of a switch-back.
        // The switch-back flow handles its own fallback via originalUser.
        if (!_isSwitchingBack) {
          tokenStorage.clearTokens();
          window.location.href = '/login';
        }

        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default api;
