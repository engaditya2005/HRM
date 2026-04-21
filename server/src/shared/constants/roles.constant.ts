
export const USER_ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  ADMIN: "ADMIN",
  BRANCH_ADMIN: "BRANCH_ADMIN",
  JUNIOR_ADMIN: "JUNIOR_ADMIN",
  HR: "HR",
  MANAGER: "MANAGER",
  EMPLOYEE: "EMPLOYEE",
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];
 
export const ROLE_HIERARCHY: Record<UserRole, number> = {
  SUPER_ADMIN: 100,
  ADMIN: 80,
  BRANCH_ADMIN: 60,
  JUNIOR_ADMIN: 50,
  HR: 40,
  MANAGER: 30,
  EMPLOYEE: 10,
} as const;

export const BRANCH_SCOPED_ROLES: ReadonlySet<UserRole> = new Set([
  USER_ROLES.BRANCH_ADMIN,
  USER_ROLES.JUNIOR_ADMIN,
  USER_ROLES.HR,
  USER_ROLES.MANAGER,
  USER_ROLES.EMPLOYEE,
]);

export const MANAGEMENT_ROLES: ReadonlySet<UserRole> = new Set([
  USER_ROLES.SUPER_ADMIN,
  USER_ROLES.ADMIN,
  USER_ROLES.BRANCH_ADMIN,
  USER_ROLES.JUNIOR_ADMIN,
  USER_ROLES.HR,
]);

export function normalizeUserRole(role?: string | null): UserRole | null {
  if (!role) return null;

  const normalized = role.trim().toUpperCase().replace(/[\s-]+/g, "_");

  switch (normalized) {
    case "SUPER_ADMIN":
    case "SUPERADMIN":
      return USER_ROLES.SUPER_ADMIN;
    case "ADMIN":
    case "COMPANY_ADMIN":
    case "COMPANYADMIN":
      return USER_ROLES.ADMIN;
    case "BRANCH_ADMIN":
    case "BRANCHADMIN":
      return USER_ROLES.BRANCH_ADMIN;
    case "JUNIOR_ADMIN":
    case "JUNIORADMIN":
      return USER_ROLES.JUNIOR_ADMIN;
    case "HR":
      return USER_ROLES.HR;
    case "MANAGER":
      return USER_ROLES.MANAGER;
    case "EMPLOYEE":
      return USER_ROLES.EMPLOYEE;
    default:
      return null;
  }
}

export function isHigherRole(roleA: UserRole, roleB: UserRole): boolean {
  return ROLE_HIERARCHY[roleA] > ROLE_HIERARCHY[roleB];
}
