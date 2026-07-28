import { Types } from "mongoose";
import { HttpStatusCode } from "axios";
import AppError from "../../errors/AppError";
import Tenant, { ITenant } from "./tenant.model";
import User from "../user/user.model";
import { UserService } from "../user/user.service";
import Branch from "../branch/branch.model";
import Department from "../department/department.model";
import Designation from "../designation/designation.model";
import Employee from "../employee/employee.model";
import type { ITenantContext } from "shared/interfaces/tenant-context.interface";
import { USER_ROLES } from "shared/constants/roles.constant";

export type CreateTenantPayload = Partial<ITenant> & {
  adminName: string;
  adminRole: "ADMIN";
  adminEmail: string;
  adminPassword: string;
};

export type UpdateTenantPayload = Partial<ITenant> & {
  adminName?: string;
  adminRole?: "ADMIN";
  adminEmail?: string;
  adminPassword?: string;
};

export class TenantService {
  async generateUniqueTenantCode(name: string) {
    const base = (name || "TEN")
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase()
      .slice(0, 6) || "TEN";

    for (let i = 0; i < 20; i += 1) {
      const random = Math.floor(1000 + Math.random() * 9000);
      const code = `${base}${random}`;
      const exists = await Tenant.exists({ code });
      if (!exists) return code;
    }

    throw new AppError(
      HttpStatusCode.InternalServerError,
      "Request Failed",
      "Unable to generate unique tenant code, please try again"
    );
  }

  async createTenant(ctx: ITenantContext, payload: CreateTenantPayload) {
    if (ctx.role !== USER_ROLES.SUPER_ADMIN) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Forbidden",
        "Only SUPER_ADMIN can create tenants"
      );
    }

    const { adminName, adminRole, adminEmail, adminPassword, code, ...tenantData } =
      payload;

    const finalCode = code?.toUpperCase()
      ? code.toUpperCase()
      : await this.generateUniqueTenantCode(payload.name || "TEN");

    const existingTenant = await Tenant.findOne({ code: finalCode }).lean().exec();
    if (existingTenant) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Tenant with this code already exists!"
      );
    }

    const existingAdmin = await User.findOne({
      email: adminEmail.toLowerCase(),
      isDeleted: false,
    })
      .select("_id")
      .lean()
      .exec();

    if (existingAdmin) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "User with this admin email already exists!"
      );
    }

    const tenant = await Tenant.create({
      ...tenantData,
      email: adminEmail.toLowerCase(),
      code: finalCode,
      createdBy: ctx.userId,
    });

    try {
      await User.create({
        name: adminName,
        email: adminEmail.toLowerCase(),
        password: adminPassword,
        role: adminRole,
        company: tenant._id,
      });
    } catch (error) {
      await Tenant.findByIdAndDelete(tenant._id).exec();
      throw error;
    }

    return tenant.toObject();
  }

  async listTenants(
    ctx: ITenantContext,
    filter: Record<string, any> = {},
    query: { page?: number; limit?: number } = { page: 1, limit: 10 }
  ) {
    if (ctx.role !== USER_ROLES.SUPER_ADMIN) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Forbidden",
        "Only SUPER_ADMIN can list tenants"
      );
    }

    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const finalFilter = { ...filter, isDeleted: false };

    const tenants = await Tenant.find(finalFilter)
      .select("-__v")
      .populate("createdBy", "name email")
      .limit(limit)
      .skip(skip)
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    const total = await Tenant.countDocuments(finalFilter).exec();

    return {
      tenants,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  async getTenantById(ctx: ITenantContext, id: string | Types.ObjectId) {
    if (ctx.role !== USER_ROLES.SUPER_ADMIN) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }

    const tenant = await Tenant.findById(id)
      .select("-__v")
      .populate("createdBy", "name email")
      .lean()
      .exec();

    if (!tenant || tenant.isDeleted) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Tenant not found!");
    }

    return tenant;
  }

  async getMyTenant(ctx: ITenantContext) {
    if (!ctx.tenantId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Tenant is required for this user"
      );
    }
    const tenant = await Tenant.findById(ctx.tenantId)
      .select("-__v")
      .populate("createdBy", "name email")
      .lean()
      .exec();
    if (!tenant || tenant.isDeleted) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Tenant not found!");
    }
    return tenant;
  }

  async updateTenant(ctx: ITenantContext, id: string | Types.ObjectId, payload: UpdateTenantPayload) {
    if (ctx.role !== USER_ROLES.SUPER_ADMIN) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }

    const { adminName, adminRole, adminEmail, adminPassword, ...tenantPayload } =
      payload;

    if (tenantPayload.code) {
      const existingTenant = await Tenant.findOne({
        code: tenantPayload.code.toUpperCase(),
        _id: { $ne: id },
      })
        .select("_id")
        .lean()
        .exec();

      if (existingTenant) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          "Tenant with this code already exists!"
        );
      }
      tenantPayload.code = tenantPayload.code.toUpperCase();
    }

    if (adminRole && adminRole !== "ADMIN") {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Admin role must be ADMIN"
      );
    }

    const adminUpdates: Record<string, any> = {};
    if (adminName) adminUpdates.name = adminName.trim();
    if (adminPassword) adminUpdates.password = adminPassword;

    const needsAdminUpdate =
      Object.keys(adminUpdates).length > 0 || Boolean(adminEmail);

    if (needsAdminUpdate) {
      const tenantAdminUser = await User.findOne({
        company: id,
        role: "ADMIN",
        isDeleted: false,
      })
        .select("_id email")
        .lean()
        .exec();

      if (!tenantAdminUser) {
        throw new AppError(
          HttpStatusCode.NotFound,
          "Request Failed",
          "Tenant admin user not found!"
        );
      }

      if (adminEmail) {
        const normalizedEmail = adminEmail.toLowerCase();
        const existingUser = await User.findOne({
          email: normalizedEmail,
          _id: { $ne: tenantAdminUser._id },
          isDeleted: false,
        })
          .select("_id")
          .lean()
          .exec();

        if (existingUser) {
          throw new AppError(
            HttpStatusCode.BadRequest,
            "Request Failed",
            "User with this admin email already exists!"
          );
        }

        adminUpdates.email = normalizedEmail;
        tenantPayload.email = normalizedEmail;
      }

      await UserService.updateUser(tenantAdminUser._id, adminUpdates);
    }

    const tenant = await Tenant.findByIdAndUpdate(id, tenantPayload, { new: true })
      .select("-__v")
      .populate("createdBy", "name email")
      .lean()
      .exec();

    if (!tenant) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Tenant not found!");
    }

    return tenant;
  }

  async updateMyTenant(
    ctx: ITenantContext,
    payload: Pick<
      UpdateTenantPayload,
      | "logo"
      | "letterSignature"
      | "letterFooter"
      | "letterPhone"
      | "letterEmail"
      | "letterCIN"
      | "address"
      | "latitude"
      | "longitude"
      | "radius"
      | "isOvertimeEnabled"
      | "otMinMinutes"
      | "otApprovalRequired"
      | "otMultiplier"
    >
  ) {
    if (!ctx.tenantId) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Tenant is required for this user"
      );
    }
    const tenant = await Tenant.findByIdAndUpdate(ctx.tenantId, payload, { new: true })
      .select("-__v")
      .lean()
      .exec();

    if (!tenant) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Tenant not found!");
    }
    return tenant;
  }

  async deleteTenant(ctx: ITenantContext, id: string | Types.ObjectId) {
    if (ctx.role !== USER_ROLES.SUPER_ADMIN) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }

    const tenant = await Tenant.findByIdAndUpdate(id, { isDeleted: true }, { new: true })
      .lean()
      .exec();
    if (!tenant) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Tenant not found!");
    }

    await Promise.all([
      Branch.updateMany({ company: id }, { isDeleted: true }).exec(),
      User.updateMany({ company: id }, { isDeleted: true }).exec(),
      Department.updateMany({ company: id }, { isDeleted: true }).exec(),
      Designation.updateMany({ company: id }, { isDeleted: true }).exec(),
      Employee.updateMany({ company: id }, { isDeleted: true }).exec(),
    ]);

    return tenant;
  }

  async toggleTenantStatus(ctx: ITenantContext, id: string | Types.ObjectId, isActive: boolean) {
    if (ctx.role !== USER_ROLES.SUPER_ADMIN) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }

    const tenant = await Tenant.findByIdAndUpdate(id, { isActive }, { new: true })
      .select("-__v")
      .lean()
      .exec();

    if (!tenant || tenant.isDeleted) {
      throw new AppError(HttpStatusCode.NotFound, "Request Failed", "Tenant not found!");
    }

    return tenant;
  }

  async countTenants(ctx: ITenantContext, filter: Record<string, any> = {}) {
    if (ctx.role !== USER_ROLES.SUPER_ADMIN) {
      throw new AppError(HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    return Tenant.countDocuments({ ...filter, isDeleted: false }).exec();
  }
}

