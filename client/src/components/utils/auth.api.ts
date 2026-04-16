import api from "../../lib/api";
import { API_ROUTES } from "../../constants/routes";
import type { AuthUser, RawAuthUser } from "../../types/types";

export const normalizeAuthUser = (input: unknown): AuthUser | null => {
  if (!input || typeof input !== "object") return null;
  const candidate = input as RawAuthUser;
  const normalizedId = candidate._id || candidate.id;

  if (!normalizedId || !candidate.name || !candidate.email || !candidate.role) {
    return null;
  }

  return {
    _id: normalizedId,
    name: candidate.name,
    email: candidate.email,
    phone: candidate.phone,
    role: candidate.role,
    company: candidate.company,
    branch: candidate.branch,
    permissions: candidate.permissions ?? [],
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
