import { useEffect, type ReactNode, useRef } from "react";
import { tokenStorage } from "../utils/tokenStorage";
import { useAuthStore } from "../../store/authStore";

const AuthProvider = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated, logout } = useAuthStore();
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  // Idle inactivity timeout (30 minutes)
  useEffect(() => {
    if (!isAuthenticated) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      return;
    }

    const resetTimer = () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      // 30 minutes of inactivity
      timeoutRef.current = setTimeout(() => {
        void logout();
      }, 30 * 60 * 1000);
    };

    // Start timer on mount/auth state change
    resetTimer();

    // User activity events to monitor
    const events = ["mousemove", "mousedown", "keypress", "scroll", "touchstart"];

    // Add listeners
    events.forEach((event) => {
      window.addEventListener(event, resetTimer);
    });

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      // Remove listeners
      events.forEach((event) => {
        window.removeEventListener(event, resetTimer);
      });
    };
  }, [isAuthenticated, logout]);

  return <>{children}</>;
};

export default AuthProvider;
