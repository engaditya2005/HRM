import type { Role } from "../constants/roles";

export interface AuthUser {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  roleLabel?: string;
  company?: string | { _id: string; name?: string; phone?: string };
  branch?: string | { _id: string; name?: string; phone?: string };
  adminRole?: { _id: string; name: string; permissions?: string[] } | string | null;
  permissions?: string[];
  isActive?: boolean;
}

export type RawAuthUser = Partial<AuthUser> & {
  id?: string;
};

export interface AuthTokens {
  accessToken?: string;
  refreshToken?: string;
}

export interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isSwitching: boolean;
  isInitializing: boolean;
  originalUser: AuthUser | null;
  isSwitched: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  fetchMe: () => Promise<void>;
  silentRefresh: () => Promise<boolean>;
  hasPermission: (permission: string) => boolean;
  hasRole: (...roles: Role[]) => boolean;
  switchToUser: (userId: string) => Promise<void>;
  switchBack: () => Promise<void>;
  clearAuth: () => void;
  _refreshPromise?: Promise<boolean> | null;
}
