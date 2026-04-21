import { Types } from "mongoose";
import { UserRole } from "../constants/roles.constant";

export interface ITenantContext {
  readonly userId: Types.ObjectId;

  readonly tenantId: Types.ObjectId | null;

  readonly branchId: Types.ObjectId | null;

  readonly role: UserRole;

  readonly permissions: ReadonlyArray<string>;

  readonly accessibleDepartments: ReadonlyArray<Types.ObjectId>;

  readonly allDepartmentsAccess: boolean;

  readonly isImpersonating: boolean;

  readonly originalUserId?: Types.ObjectId;
}

export interface ITenantFilter {
  company: Types.ObjectId;
  branch?: Types.ObjectId;
  department?: { $in: Types.ObjectId[] };
  isDeleted?: boolean;
}