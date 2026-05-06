export const APP_ROUTES = {
  LOGIN: '/login',
  REGISTER: '/register',
  DASHBOARD: '/dashboard',
  COMPANIES: '/companies',
  BRANCHES: '/branches',
  USERS: '/users',
  BIOMETRIC_ENROLLMENT: '/biometric-enrollment',
  BIOMETRIC_DEVICE_MANAGEMENT: '/biometric-devices',
  SETTINGS: '/settings',
  ADMIN_ACCOUNTS: '/admin-accounts',
  ADMIN_ACCESS: '/admin-access',
} as const;

export const API_ROUTES = {
  AUTH: {
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    LOGOUT: '/auth/logout',
    REFRESH: '/auth/refresh',
    ME: '/auth/me',
    SWITCH_USER: '/auth/switch-user',
  },
  USERS: {
    BASE: '/users',
    BY_ID: (id: string) => `/users/${id}`,
    RESET_PASSWORD: (id: string) => `/users/${id}/reset-password`,
  },
  ADMIN_ACCESS: {
    ROLES: '/admin-access/roles',
    ROLE_BY_ID: (id: string) => `/admin-access/roles/${id}`,
    ACCOUNTS: '/admin-access/accounts',
    ACCOUNT_BY_ID: (id: string) => `/admin-access/accounts/${id}`,
  },
  TENANTS: {
    BASE: '/tenants',
    SELF: '/tenants/self',
    BY_ID: (id: string) => `/tenants/${id}`,
  },
  BRANCHES: {
    BASE: '/branches',
  },
} as const;

