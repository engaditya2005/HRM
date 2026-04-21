import { useAuthStore } from "../store/authStore";

export const useAuth = () => {
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isLoading = useAuthStore((state) => state.isLoading);
  const isInitializing = useAuthStore((state) => state.isInitializing);

  const login = useAuthStore((state) => state.login);
  const logout = useAuthStore((state) => state.logout);
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const silentRefresh = useAuthStore((state) => state.silentRefresh);
  const hasRole = useAuthStore((state) => state.hasRole);
  const hasPermission = useAuthStore((state) => state.hasPermission);

  return {
    user,
    isAuthenticated,
    isLoading,
    isInitializing,
    login,
    logout,
    clearAuth,
    silentRefresh,
    hasRole,
    hasPermission,
  };
};
