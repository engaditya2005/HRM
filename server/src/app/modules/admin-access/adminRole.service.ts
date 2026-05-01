import { Types } from "mongoose";
import httpStatus from "http-status";
import User from "../user/user.model";
import { IUserDocument } from "../user/user.types";
import AdminRole from "./adminRole.model";
import { IAdminRoleDocument } from "./adminRole.types";
import AppError from "../../errors/AppError";
import { ITenantContext } from "shared/interfaces/tenant-context.interface";
import { USER_ROLES } from "shared/constants/roles.constant";

type CompanyRef = string | Types.ObjectId;

interface ILoggedInUser {
  _id: Types.ObjectId;
  role: string;
  company?: Types.ObjectId | string | null;
}

interface IRolePayload {
  name: string;
  description?: string;
  permissions: string[];
  company?: string | null;
}

interface IAccountPayload {
  name: string;
  email: string;
  phone?: string;
  password?: string;
  adminRole: string;
  isActive?: boolean;
  allDepartmentsAccess?: boolean;
  accessibleDepartments?: string[];
}

const ADMIN_ACCOUNT_ROLES = new Set(["ADMIN", "JUNIOR_ADMIN", "HR", "MANAGER"]);

function buildAdminRoleScope(companyId: CompanyRef, ctx?: ITenantContext) {
  const resolvedCompanyId = ctx?.tenantId ?? companyId;
  const resolvedBranchId =
    ctx?.role && ctx.role !== USER_ROLES.SUPER_ADMIN ? ctx.branchId : null;

  return {
    company: new Types.ObjectId(resolvedCompanyId.toString()),
    branch: resolvedBranchId ? new Types.ObjectId(resolvedBranchId.toString()) : null,
  };
}

function buildAdminAccountScope(companyId: CompanyRef, ctx?: ITenantContext) {
  const resolvedCompanyId = ctx?.tenantId ?? companyId;

  if (ctx?.role === USER_ROLES.SUPER_ADMIN || !ctx) {
    return {
      company: new Types.ObjectId(resolvedCompanyId.toString()),
    };
  }

  return {
    company: new Types.ObjectId(resolvedCompanyId.toString()),
    branch: ctx.branchId ? new Types.ObjectId(ctx.branchId.toString()) : null,
  };
}

export class AdminRoleService {
  static async listRoles(companyId: CompanyRef, ctx?: ITenantContext) {
    const resolvedCompanyId = ctx?.tenantId ?? companyId;
    const resolvedBranchId =
      ctx?.role && ctx.role !== USER_ROLES.SUPER_ADMIN ? ctx.branchId : null;

    const companyObjectId = new Types.ObjectId(resolvedCompanyId.toString());

    // Build a precise filter so branch-level roles don't leak into company-level and vice versa
    let roleFilter: Record<string, unknown>;
    if (resolvedBranchId) {
      // Branch Admin: only show roles scoped to THIS branch
      roleFilter = {
        company: companyObjectId,
        branch: new Types.ObjectId(resolvedBranchId.toString()),
        isDeleted: false,
      };
    } else {
      // Company Admin / Super Admin: only show roles with NO branch (company-level)
      roleFilter = {
        company: companyObjectId,
        $or: [{ branch: { $exists: false } }, { branch: null }],
        isDeleted: false,
      };
    }

    const roles = await AdminRole.find(roleFilter)
      .sort({ createdAt: -1 })
      .lean<IAdminRoleDocument[]>()
      .exec();

    // Count assigned users with same precise filter
    const userMatchFilter: Record<string, unknown> = {
      company: companyObjectId,
      isDeleted: false,
      adminRole: { $ne: null },
    };
    if (resolvedBranchId) {
      userMatchFilter.branch = new Types.ObjectId(resolvedBranchId.toString());
    } else {
      userMatchFilter.$or = [{ branch: { $exists: false } }, { branch: null }];
    }

    const counts = await User.aggregate([
      { $match: userMatchFilter },
      { $group: { _id: "$adminRole", total: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    for (const item of counts) {
      if (item?._id) {
        countMap.set(item._id.toString(), item.total || 0);
      }
    }

    return roles.map((role) => ({
      ...role,
      assignedAccounts: countMap.get(role._id.toString()) || 0,
    }));
  }


  static async createRole(payload: IRolePayload, companyId: CompanyRef, ctx?: ITenantContext) {
    const scope = buildAdminRoleScope(companyId, ctx);

    const role = await AdminRole.create({
      name: payload.name.trim(),
      description: payload.description?.trim() || "",
      permissions: [...new Set(payload.permissions.filter(Boolean))],
      ...scope,
    });

    return role.toJSON();
  }

  static async updateRole(
    roleId: string,
    payload: Partial<IRolePayload> & { isActive?: boolean },
    companyId: CompanyRef,
    ctx?: ITenantContext
  ) {
    const scope = buildAdminRoleScope(companyId, ctx);

    const role = await AdminRole.findOne({
      _id: new Types.ObjectId(roleId),
      ...scope,
      isDeleted: false,
    }).exec();

    if (!role) {
      throw new AppError(httpStatus.NOT_FOUND, "Role not found", "Role not found");
    }

    if (typeof payload.name === "string") role.name = payload.name.trim();
    if (typeof payload.description === "string") role.description = payload.description.trim();
    if (Array.isArray(payload.permissions)) {
      role.permissions = [...new Set(payload.permissions.filter(Boolean))];
    }
    if (typeof payload.isActive === "boolean") role.isActive = payload.isActive;

    await role.save();

    await User.updateMany(
      {
        company: new Types.ObjectId(companyId.toString()),
        adminRole: role._id,
        isDeleted: false,
      },
      {
        $set: {
          permissions: role.permissions,
        },
      }
    ).exec();

    return role.toJSON();
  }

  static async deactivateRole(roleId: string, companyId: CompanyRef, ctx?: ITenantContext) {
    const scope = buildAdminRoleScope(companyId, ctx);

    const role = await AdminRole.findOneAndUpdate(
      {
        _id: new Types.ObjectId(roleId),
        ...scope,
        isDeleted: false,
      },
      {
        $set: {
          isDeleted: true,
          isActive: false,
        },
      },
      { new: true }
    ).exec();

    if (!role) {
      throw new AppError(httpStatus.NOT_FOUND, "Role not found", "Role not found");
    }

    return role.toJSON();
  }

  static async listAccounts(companyId: CompanyRef, ctx?: ITenantContext) {
    const scope = buildAdminAccountScope(companyId, ctx);

    return User.find({
      ...scope,
      role: { $in: [...ADMIN_ACCOUNT_ROLES] },
      adminRole: { $ne: null },
      isDeleted: false,
    })
      .select("-password")
      .populate("adminRole", "name permissions isActive")
      .sort({ createdAt: -1 })
      .lean()
      .exec();
  }

  static async createAccount(
    payload: IAccountPayload,
    companyId: CompanyRef,
    createdBy: Types.ObjectId,
    ctx?: ITenantContext
  ) {
    const accountScope = buildAdminAccountScope(companyId, ctx);
    const adminRole = await AdminRole.findOne({
      _id: new Types.ObjectId(payload.adminRole),
      ...buildAdminRoleScope(companyId, ctx),
      isDeleted: false,
      isActive: true,
    }).lean<IAdminRoleDocument>();

    if (!adminRole) {
      throw new AppError(httpStatus.BAD_REQUEST, "Invalid admin role", "Selected admin role does not exist");
    }

    const email = payload.email.toLowerCase().trim();
    const existing = await User.findOne({
      email,
      isDeleted: false,
    }).select("_id isDeleted").lean().exec();

    if (existing) {
      throw new AppError(httpStatus.CONFLICT, "Email already exists", "A user with this email already exists");
    }

    const user = await User.create({
      name: payload.name.trim(),
      email,
      phone: payload.phone?.trim(),
      password: payload.password,
      role: "ADMIN",
      company: new Types.ObjectId(companyId.toString()),
      ...(accountScope.branch ? { branch: accountScope.branch } : {}),
      permissions: adminRole.permissions,
      adminRole: adminRole._id,
      allDepartmentsAccess: payload.allDepartmentsAccess ?? true,
      accessibleDepartments:
        payload.allDepartmentsAccess === false && Array.isArray(payload.accessibleDepartments)
          ? payload.accessibleDepartments.map((id) => new Types.ObjectId(id))
          : [],
    });

    return User.findById(user._id as Types.ObjectId)
      .select("-password")
      .populate("adminRole", "name permissions isActive")
      .lean()
      .exec();
  }

  static async updateAccount(
    userId: string,
    payload: Partial<IAccountPayload> & { isActive?: boolean },
    companyId: CompanyRef,
    ctx?: ITenantContext
  ) {
    const scope = buildAdminAccountScope(companyId, ctx);

    const user = await User.findOne({
      _id: new Types.ObjectId(userId),
      ...scope,
      isDeleted: false,
      role: { $in: [...ADMIN_ACCOUNT_ROLES] },
    }).exec();

    if (!user) {
      throw new AppError(httpStatus.NOT_FOUND, "Account not found", "Admin account not found");
    }

    if (typeof payload.name === "string") user.name = payload.name.trim();
    if (typeof payload.email === "string") user.email = payload.email.toLowerCase().trim();
    if (typeof payload.phone === "string") user.phone = payload.phone.trim();
    if (typeof payload.password === "string" && payload.password.trim()) {
      user.password = payload.password;
    }
    if (typeof payload.isActive === "boolean") user.isActive = payload.isActive;

    // Department access update
    if (typeof payload.allDepartmentsAccess === "boolean") {
      user.allDepartmentsAccess = payload.allDepartmentsAccess;
      if (!payload.allDepartmentsAccess && Array.isArray(payload.accessibleDepartments)) {
        user.accessibleDepartments = payload.accessibleDepartments.map((id) => new Types.ObjectId(id)) as any;
      } else {
        user.accessibleDepartments = [] as any;
      }
    }

    if (payload.adminRole) {
      const adminRole = await AdminRole.findOne({
        _id: new Types.ObjectId(payload.adminRole),
        ...buildAdminRoleScope(companyId, ctx),
        isDeleted: false,
        isActive: true,
      }).lean<IAdminRoleDocument>();

      if (!adminRole) {
        throw new AppError(httpStatus.BAD_REQUEST, "Invalid admin role", "Selected admin role does not exist");
      }

      user.adminRole = adminRole._id;
      user.permissions = adminRole.permissions;
    }

    await user.save();

    return User.findById(user._id as Types.ObjectId)
      .select("-password")
      .populate("adminRole", "name permissions isActive")
      .lean()
      .exec();
  }

  static async deleteAccount(
    userId: string,
    deletedBy: Types.ObjectId,
    companyId: CompanyRef,
    ctx?: ITenantContext
  ) {
    const scope = buildAdminAccountScope(companyId, ctx);

    const user = await User.findOne({
      _id: new Types.ObjectId(userId),
      ...scope,
      isDeleted: false,
      role: { $in: [...ADMIN_ACCOUNT_ROLES] },
    }).exec();

    if (!user) {
      throw new AppError(httpStatus.NOT_FOUND, "Account not found", "Admin account not found");
    }

    user.isDeleted = true;
    user.isActive = false;
    user.deletedAt = new Date();
    user.deletedBy = deletedBy;
    await user.save();

    return user.toJSON();
  }
}
