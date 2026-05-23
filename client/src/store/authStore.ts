import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ROLES, type Role } from "../constants/roles";
import { authApi, normalizeAuthUser } from "../components/utils/auth.api";
import { tokenStorage } from "../components/utils/tokenStorage";
import { parseAuthTokens } from "../lib/parseAuthTokens";
import { setSwitchingBack } from "../lib/api";
import type { AuthState } from "../types/types";

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      isSwitching: false,
      isInitializing: true,
      originalUser: null,
      isSwitched: false,

      login: async (email: string, password: string) => {
        set({ isLoading: true });
        try {
          const payload = await authApi.login(email, password);
          tokenStorage.setTokens(parseAuthTokens(payload));

          const loginUser = normalizeAuthUser(payload.user);

          try {
            const meData = await authApi.me();
            const meUser = normalizeAuthUser(meData?.user ?? meData);
            if (meUser) {
              set({
                user: meUser,
                isAuthenticated: true,
                isLoading: false,
                isInitializing: false,
              });
              return;
            }
          } catch {
            // fallback to user from login response
          }

          if (loginUser) {
            set({
              user: loginUser,
              isAuthenticated: true,
              isLoading: false,
              isInitializing: false,
            });
            return;
          }

          throw new Error("Unable to authenticate user");
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      clearAuth: () => {
        tokenStorage.clearTokens();
        tokenStorage.clearOriginalTokens();
        set({
          user: null,
          isAuthenticated: false,
          originalUser: null,
          isSwitched: false,
          isLoading: false,
          isSwitching: false,
          isInitializing: false,
        });
      },

      logout: async () => {
        await authApi.logout().catch(() => undefined);
        get().clearAuth();
      },

      fetchMe: async () => {
        try {
          const meData = await authApi.me();
          const meUser = normalizeAuthUser(meData?.user ?? meData);
          if (!meUser) {
            get().clearAuth();
            return;
          }
          set({ user: meUser, isAuthenticated: true });
        } catch {
          get().clearAuth();
        }
      },

      silentRefresh: async () => {
        if (get()._refreshPromise) {
          return get()._refreshPromise as Promise<boolean>;
        }

        const refreshPromise = (async () => {
          try {
            const accessToken = tokenStorage.getAccessToken();
            const refreshToken = tokenStorage.getRefreshToken();

            if (!accessToken && !refreshToken) {
              set({ isInitializing: false });
              return false;
            }

            if (!accessToken) {
              if (!refreshToken) {
                throw new Error("Refresh token is missing");
              }
              const refreshData = await authApi.refresh(refreshToken);
              tokenStorage.setTokens(parseAuthTokens(refreshData));
            }

            const meData = await authApi.me();
            const meUser = normalizeAuthUser(meData?.user ?? meData);
            if (!meUser) {
              throw new Error("Unable to parse current user");
            }

            set({ user: meUser, isAuthenticated: true, isInitializing: false });
            return true;
          } catch {
            if (!get().isAuthenticated) {
              get().clearAuth();
            } else {
              set({ isInitializing: false });
            }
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
        const hasCustomAdminRole = !!user.adminRole;
        if (user.role === ROLES.SUPER_ADMIN) {
          return true;
        }
        if (
          !hasCustomAdminRole &&
          (user.role === ROLES.ADMIN ||
            user.role === ROLES.BRANCH_ADMIN ||
            user.role === ROLES.JUNIOR_ADMIN ||
            user.role === ROLES.HR)
        ) {
          return true;
        }
        return (
          user.permissions?.includes(permission) ||
          user.permissions?.includes("ALL") ||
          false
        );
      },

      hasRole: (...roles: Role[]) => {
        const { user } = get();
        if (!user) return false;
        return roles.includes(user.role);
      },

      switchToUser: async (userId: string) => {
        const { user, isSwitched, originalUser } = get();
        if (!user || user.role !== ROLES.SUPER_ADMIN) {
          throw new Error("Only super admin can switch accounts");
        }

        set({ isLoading: true, isSwitching: true, isInitializing: true });
        try {
          const payload = await authApi.switchUser(userId);
          const switchedUser = normalizeAuthUser(payload.user);
          const tokens = parseAuthTokens(payload);
          if (!switchedUser || !tokens.accessToken) {
            throw new Error("Selected account not found");
          }

          if (!isSwitched && !tokenStorage.hasOriginalTokens()) {
            tokenStorage.saveOriginalTokensForSwitch();
          }
          tokenStorage.setTokens(tokens);

          const meData = await authApi.me().catch(() => null);
          const activeUser =
            normalizeAuthUser(meData?.user ?? meData) ?? switchedUser;

          set({
            originalUser: originalUser ?? user,
            user: activeUser,
            isSwitched: true,
            isAuthenticated: true,
            isLoading: false,
            isSwitching: false,
            isInitializing: false,
          });
        } catch (error) {
          set({ isLoading: false, isSwitching: false, isInitializing: false });
          throw error;
        }
      },

      switchBack: async () => {
        const { isSwitched, isLoading, isSwitching } = get();
        if (!isSwitched || isLoading || isSwitching) return;

        set({ isLoading: true, isSwitching: true, isInitializing: true });
        // Tell axios interceptor to NOT force-logout if token is expired
        setSwitchingBack(true);
        try {
          const originalUser = get().originalUser;
          const originalTokens = tokenStorage.restoreOriginalTokensAfterSwitch();
          if (!originalUser || !originalTokens.accessToken) {
            throw new Error("Failed to restore original session");
          }

          tokenStorage.setTokens({
            accessToken: originalTokens.accessToken,
            refreshToken: originalTokens.refreshToken ?? undefined,
          });
          tokenStorage.clearOriginalTokens();

          // Try to get fresh user data; if access token expired, try refreshing first
          let activeUser = originalUser;
          try {
            const meData = await authApi.me();
            const meUser = normalizeAuthUser(meData?.user ?? meData);
            if (meUser) activeUser = meUser;
          } catch {
            // me() failed — try silent token refresh if we have original refresh token
            try {
              const currentRefresh = tokenStorage.getRefreshToken();
              if (currentRefresh) {
                const refreshData = await authApi.refresh(currentRefresh);
                const newTokens = parseAuthTokens(refreshData);
                if (newTokens.accessToken) {
                  tokenStorage.setTokens(newTokens);
                  const meData = await authApi.me();
                  const meUser = normalizeAuthUser(meData?.user ?? meData);
                  if (meUser) activeUser = meUser;
                }
              }
            } catch {
              // Refresh also failed — use cached originalUser as fallback.
              // User will be asked to re-login on next protected action.
            }
          }

          set({
            user: activeUser,
            originalUser: null,
            isSwitched: false,
            isAuthenticated: true,
            isLoading: false,
            isSwitching: false,
            isInitializing: false,
          });
        } catch (error) {
          set({ isLoading: false, isSwitching: false, isInitializing: false });
          throw error;
        } finally {
          setSwitchingBack(false);
        }
      },
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({
        user: state.user,
        originalUser: state.originalUser,
        isSwitched: state.isSwitched,
      }),
      onRehydrateStorage: () => {
        return (state) => {
          if (!state) return;
          const hasToken = tokenStorage.hasAnyToken();
          if (!hasToken) {
            state.user = null;
            state.originalUser = null;
            state.isSwitched = false;
          }
          state.isAuthenticated = hasToken && !!state.user;
          state.isInitializing = hasToken;
        };
      },
    }
  )
);
