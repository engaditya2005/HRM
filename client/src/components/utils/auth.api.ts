import api from "../../lib/api";
import { API_ROUTES } from "../../constants/routes";
import { ROLES } from "../../constants/roles";
import type { AuthUser, RawAuthUser } from "../../types/types";

const normalizeRole = (role: unknown): AuthUser["role"] | null => {
  if (typeof role !== "string") return null;

  const normalized = role.trim().toUpperCase().replace(/[\s-]+/g, "_");

  switch (normalized) {
    case "SUPER_ADMIN":
    case "SUPERADMIN":
      return ROLES.SUPER_ADMIN;
    case "ADMIN":
    case "COMPANY_ADMIN":
    case "COMPANYADMIN":
      return ROLES.ADMIN;
    case "BRANCH_ADMIN":
    case "BRANCHADMIN":
      return ROLES.BRANCH_ADMIN;
    case "JUNIOR_ADMIN":
    case "JUNIORADMIN":
      return ROLES.JUNIOR_ADMIN;
    case "HR":
      return ROLES.HR;
    case "MANAGER":
      return ROLES.MANAGER;
    case "EMPLOYEE":
      return ROLES.EMPLOYEE;
    default:
      return null;
  }
};

export const normalizeAuthUser = (input: unknown): AuthUser | null => {
  if (!input || typeof input !== "object") return null;
  const candidate = input as RawAuthUser;
  const normalizedId = candidate._id || candidate.id;
  const normalizedRole = normalizeRole(candidate.role);
  const hasCustomAdminRole =
    !!candidate.adminRole && typeof candidate.adminRole === "object";
  const effectiveRole =
    hasCustomAdminRole && normalizedRole !== ROLES.SUPER_ADMIN
      ? ROLES.ADMIN
      : normalizedRole;

  if (!normalizedId || !candidate.name || !candidate.email || !effectiveRole) {
    return null;
  }

  return {
    _id: normalizedId,
    name: candidate.name,
    email: candidate.email,
    phone: candidate.phone,
    role: effectiveRole,
    roleLabel:
      typeof candidate.roleLabel === "string"
        ? candidate.roleLabel
        : typeof candidate.adminRole === "object" && candidate.adminRole
          ? candidate.adminRole.name
          : undefined,
    company: candidate.company,
    branch: candidate.branch,
    adminRole: candidate.adminRole as AuthUser["adminRole"],
    permissions:
      typeof candidate.adminRole === "object" && candidate.adminRole
        ? candidate.adminRole.permissions ?? []
        : candidate.permissions ?? [],
    isActive: candidate.isActive,
  };
};

export const authApi = {
  async login(email: string, password: string) {
    const response = await api.post(API_ROUTES.AUTH.LOGIN, { email, password });
    return response.data?.data ?? {};
  },

  async me() {
    const response = await api.get(API_ROUTES.AUTH.ME);
    return response.data?.data ?? {};
  },

  async refresh(refreshToken: string) {
    const response = await api.post(API_ROUTES.AUTH.REFRESH, { refreshToken });
    return response.data?.data ?? {};
  },

  async logout() {
    await api.post(API_ROUTES.AUTH.LOGOUT);
  },

  async switchUser(targetUserId: string) {
    const response = await api.post(API_ROUTES.AUTH.SWITCH_USER, { targetUserId });
    return response.data?.data ?? {};
  },
};
