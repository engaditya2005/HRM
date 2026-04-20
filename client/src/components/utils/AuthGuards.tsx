import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { APP_ROUTES } from "../../constants/routes";
import type { Role } from "../../constants/roles";
import { useAuth } from "../../hooks/useAuth";

const AuthLoadingScreen = () => (
  <div className="min-h-screen flex items-center justify-center bg-slate-950">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-teal-500" />
  </div>
);

export const ProtectedRoute = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated, isInitializing } = useAuth();

  if (isInitializing) return <AuthLoadingScreen />;
  if (!isAuthenticated) return <Navigate to={APP_ROUTES.LOGIN} replace />;

  return <>{children}</>;
};

export const PublicOnlyRoute = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated, isInitializing } = useAuth();

  if (isInitializing) return <AuthLoadingScreen />;
  if (isAuthenticated) return <Navigate to={APP_ROUTES.DASHBOARD} replace />;

  return <>{children}</>;
};

export const CatchAllRedirect = () => {
  const { isAuthenticated, isInitializing } = useAuth();

  if (isInitializing) return <AuthLoadingScreen />;
  if (!isAuthenticated) {
    return <Navigate to={APP_ROUTES.LOGIN} replace />;
  }
  return <Navigate to={APP_ROUTES.DASHBOARD} replace />;
};

export const RoleRoute = ({
  children,
  roles,
  permissions,
}: {
  children: ReactNode;
  roles: Role[];
  permissions?: string[];
}) => {
  const { user, hasRole, hasPermission, isInitializing } = useAuth();

  if (isInitializing) return <AuthLoadingScreen />;
  if (!user) {
    return <Navigate to={APP_ROUTES.DASHBOARD} replace />;
  }

  const isCustomAdminRole = !!user.adminRole;

  if (permissions && permissions.length > 0) {
    const allowedByPermission = permissions.some((permission) =>
      hasPermission(permission)
    );

    if (allowedByPermission) {
      return <>{children}</>;
    }

    if (isCustomAdminRole) {
      return <Navigate to={APP_ROUTES.DASHBOARD} replace />;
    }
  }

  if (!hasRole(...roles)) {
    return <Navigate to={APP_ROUTES.DASHBOARD} replace />;
  }

  return <>{children}</>;
};
