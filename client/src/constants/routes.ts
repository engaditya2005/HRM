export const APP_ROUTES = {
  LOGIN: '/login',
  REGISTER: '/register',
  DASHBOARD: '/dashboard',
  COMPANIES: '/companies',
  BRANCHES: '/branches',
  USERS: '/users',
  SETTINGS: '/settings',
  ADMIN_ACCOUNTS: '/admin-accounts',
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
  TENANTS: {
    BASE: '/tenants',
    SELF: '/tenants/self',
    BY_ID: (id: string) => `/tenants/${id}`,
  },
  BRANCHES: {
    BASE: '/branches',
  },
} as const;

