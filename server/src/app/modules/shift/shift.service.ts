import { HttpStatusCode } from "axios";
import AppError from "../../errors/AppError";
import { Types } from "mongoose";
import type { ITenantContext } from "../../../shared/interfaces/tenant-context.interface";
import { USER_ROLES } from "../../../shared/constants/roles.constant";
import type { IShift } from "./shift.model";
import { ShiftRepository } from "./shift.repository";

export class ShiftService {
  private static readonly repo = new ShiftRepository();

  static async createShift(ctx: ITenantContext, payload: Partial<IShift>) {
    if (ctx.role === USER_ROLES.SUPER_ADMIN) {
      if (!payload.company) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          "Tenant is required"
        );
      }
    } else if (!ctx.tenantId) {
      throw new AppError(
        HttpStatusCode.Forbidden,
        "Forbidden",
        "Tenant context is required"
      );
    }

    const code = payload.code?.toUpperCase();

    const existingName = payload.name
      ? await this.repo.findByName(ctx, payload.name)
      : null;

    if (existingName) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Shift with this name already exists!"
      );
    }

    const existingCode = code ? await this.repo.findByCode(ctx, code) : null;

    if (existingCode) {
      throw new AppError(
        HttpStatusCode.BadRequest,
        "Request Failed",
        "Shift with this code already exists!"
      );
    }

    if (payload.isDefault) {
      await this.repo.unsetDefault(ctx);
    }

    const shift = await this.repo.create(ctx, {
      ...payload,
      code,
      createdBy: ctx.userId,
    });

    return shift;
  }

  static async getAllShifts(
    ctx: ITenantContext,
    filter: Record<string, unknown> = {},
    query: { page?: number; limit?: number } = { page: 1, limit: 10 }
  ) {
    const page = query.page || 1;
    const limit = query.limit || 10;

    const result = await this.repo.findPaginated(
      ctx,
      filter as any,
      {
        page,
        limit,
        searchFields: ["name", "code"],
      },
      ["company", "branch"]
    );

    return {
      shifts: result.data,
      total: result.pagination.total,
      page: result.pagination.page,
      totalPages: result.pagination.totalPages,
    };
  }

  static async getShiftById(ctx: ITenantContext, _id: string | Types.ObjectId) {
    const shift = await this.repo.findById(ctx, _id, ["company", "branch"]);

    if (!shift) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Shift not found!"
      );
    }

    return shift;
  }

  static async updateShift(
    ctx: ITenantContext,
    _id: string | Types.ObjectId,
    payload: Partial<IShift>
  ) {
    const existingShift = await this.getShiftById(ctx, _id);

    if (payload.name) {
      const duplicateName = await this.repo.findByName(ctx, payload.name, _id);

      if (duplicateName) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          "Shift with this name already exists!"
        );
      }
    }

    if (payload.code) {
      const nextCode = payload.code.toUpperCase();
      const duplicateCode = await this.repo.findByCode(ctx, nextCode, _id);

      if (duplicateCode) {
        throw new AppError(
          HttpStatusCode.BadRequest,
          "Request Failed",
          "Shift with this code already exists!"
        );
      }
      payload.code = nextCode;
    }

    if (payload.isDefault) {
      await this.repo.unsetDefault(ctx);
    }

    const updated = await this.repo.updateById(ctx, _id, payload);
    if (!updated) return existingShift;

    // Keep response shape consistent with previous controller/service.
    const hydrated = await this.repo.findById(ctx, _id, ["company", "branch"]);
    return hydrated ?? updated;
  }

  static async deleteShift(ctx: ITenantContext, _id: string | Types.ObjectId) {
    const deleted = await this.repo.softDelete(ctx, _id);
    if (!deleted) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Shift not found!"
      );
    }
    return deleted;
  }

  static async toggleShiftStatus(
    ctx: ITenantContext,
    _id: string | Types.ObjectId,
    isActive: boolean
  ) {
    const updated = await this.repo.updateById(ctx, _id, { isActive } as any);
    if (!updated) {
      throw new AppError(
        HttpStatusCode.NotFound,
        "Request Failed",
        "Shift not found!"
      );
    }
    return updated;
  }

  static async getShiftDropdown(ctx: ITenantContext, filter: Record<string, any>) {
    const finalFilter: Record<string, unknown> = {
      ...filter,
      isActive: true,
    };

    return this.repo.findDropdown(ctx, finalFilter as any);
  }
}
