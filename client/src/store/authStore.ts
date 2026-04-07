import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from '../lib/api';

export interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'BRANCH_ADMIN' | 'JUNIOR_ADMIN' | 'HR' | 'MANAGER' | 'EMPLOYEE';
  company?: string | { _id: string; name?: string; phone?: string };
  branch?: string | { _id: string; name?: string; phone?: string };
  permissions?: string[];
  isActive?: boolean;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitializing: boolean;
  originalUser: User | null;
  isSwitched: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  fetchMe: () => Promise<void>;
  silentRefresh: () => Promise<boolean>;
  hasPermission: (permission: string) => boolean;
  hasRole: (...roles: string[]) => boolean;
  switchToUser: (userId: string) => Promise<void>;
  switchBack: () => Promise<void>;
  clearAuth: () => void;
  _refreshPromise?: Promise<boolean> | null;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      isInitializing: true,
      originalUser: null,
      isSwitched: false,

      login: async (email: string, password: string) => {
        set({ isLoading: true });
        try {
          const response = await api.post('/auth/login', { email, password });
          const { tokens, user } = response.data.data;

          // Store only the short-lived access token in sessionStorage
          // Refresh token is automatically stored in httpOnly cookie by the server
          sessionStorage.setItem('accessToken', tokens.accessToken);

          try {
            const meResponse = await api.get('/auth/me');
            set({ user: meResponse.data.data.user, isAuthenticated: true, isLoading: false });
          } catch {
            // Fallback to login response user if /auth/me fails
            set({ user, isAuthenticated: true, isLoading: false });
          }
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      clearAuth: () => {
        sessionStorage.removeItem('accessToken');
        set({
          user: null,
          isAuthenticated: false,
          originalUser: null,
          isSwitched: false,
          isLoading: false,
          isInitializing: false,
        });
      },

      logout: async () => {
        try {
          await api.post('/auth/logout');
        } catch {
          // ignore errors
        } finally {
          get().clearAuth();
        }
      },

      fetchMe: async () => {
        try {
          const response = await api.get('/auth/me');
          set({ user: response.data.data.user, isAuthenticated: true });
        } catch {
          get().clearAuth();
        }
      },

      // Define a module-level variable to hold the refresh promise
      // outside the store state to prevent reactivity issues
      silentRefresh: async () => {
        // If there's an ongoing API call for refresh, return its result to prevent concurrent rotation
        if (get()._refreshPromise) {
          return get()._refreshPromise as Promise<boolean>;
        }

        const refreshPromise = (async () => {
          try {
            // Check if we have an access token in sessionStorage
            const accessToken = sessionStorage.getItem('accessToken');
            
            // If no access token exists, try to refresh from server using refresh token cookie
            if (!accessToken) {
              const response = await api.post('/auth/refresh-token', {});
              const { accessToken: newAccessToken } = response.data.data.tokens;
              sessionStorage.setItem('accessToken', newAccessToken);
            }

            // Fetch current user info to validate session
            const meResponse = await api.get('/auth/me');
            set({ user: meResponse.data.data.user, isAuthenticated: true, isInitializing: false });
            return true;
          } catch {
            get().clearAuth();
            return false;
          } finally {
            set({ _refreshPromise: null });
          }
        })();

        set({ _refreshPromise: refreshPromise });
        return refreshPromise;
      },

      hasPermission: (permission: string) => {
        const { user } = get();
        if (!user) return false;
        if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN' || user.role === 'BRANCH_ADMIN') return true;
        return user.permissions?.includes(permission) || user.permissions?.includes('ALL') || false;
      },

      hasRole: (...roles: string[]) => {
        const { user } = get();
        if (!user) return false;
        return roles.includes(user.role);
      },

      switchToUser: async (userId: string) => {
        const { user } = get();
        if (!user || (user.role !== 'SUPER_ADMIN' && user.role !== 'ADMIN')) {
          throw new Error('Only super admin or company admin can switch accounts');
        }

        set({ isLoading: true });
        try {
          const response = await api.post(`/auth/switch-user/${userId}`);
          const switchedUser = response.data?.data?.user as User | undefined;
          const accessToken = response.data?.data?.accessToken as string | undefined;

          if (!switchedUser || !accessToken) {
            throw new Error('Selected account not found');
          }

          // Save current access token to restore on switchBack
          const currentAccessToken = sessionStorage.getItem('accessToken');
          sessionStorage.setItem('originalAccessToken', currentAccessToken || '');

          // Set new access token
          sessionStorage.setItem('accessToken', accessToken);
          // Note: new refresh token cookie is set automatically by server

          set({
            originalUser: user,
            user: switchedUser,
            isSwitched: true,
            isLoading: false,
          });
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      switchBack: async () => {
        const { isSwitched, isLoading } = get();
        if (!isSwitched || isLoading) return;

        set({ isLoading: true });
        try {
          const response = await api.post('/auth/switch-back');
          const originalUser = response.data?.data?.user as User | undefined;
          const accessToken = response.data?.data?.accessToken as string | undefined;

          if (!originalUser || !accessToken) {
            throw new Error('Failed to restore original session');
          }

          // Set original access token
          sessionStorage.setItem('accessToken', accessToken);
          sessionStorage.removeItem('originalAccessToken');

          set({
            user: originalUser,
            originalUser: null,
            isSwitched: false,
            isLoading: false,
          });
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        // Only persist user info for display; authentication is re-validated via cookie on load
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        originalUser: state.originalUser,
        isSwitched: state.isSwitched,
      }),
    }
  )
);
