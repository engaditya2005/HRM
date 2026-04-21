import { useEffect, type ReactNode } from "react";
import { tokenStorage } from "../utils/tokenStorage";
import { useAuthStore } from "../../store/authStore";

const AuthProvider = ({ children }: { children: ReactNode }) => {
  useEffect(() => {
    const bootstrap = () => {
      if (tokenStorage.hasAnyToken()) {
        void useAuthStore.getState().silentRefresh();
        return;
      }
      useAuthStore.setState({
        isInitializing: false,
        isAuthenticated: false,
        user: null,
      });
    };

    if (useAuthStore.persist.hasHydrated()) {
      bootstrap();
      return;
    }
    return useAuthStore.persist.onFinishHydration(() => {
      bootstrap();
    });
  }, []);

  return <>{children}</>;
};

export default AuthProvider;
