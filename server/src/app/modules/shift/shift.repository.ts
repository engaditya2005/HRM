import { Types } from "mongoose";
import type { QueryFilter } from "mongoose";
import { BaseRepository } from "../../../shared/base.repository";
import { ForbiddenError } from "../../../core/errors/forbidden.error";
import { BRANCH_SCOPED_ROLES, USER_ROLES } from "../../../shared/constants/roles.constant";
import type { ITenantContext } from "../../../shared/interfaces/tenant-context.interface";
import Shift, { type IShift } from "./shift.model";

export class ShiftRepository extends BaseRepository<IShift> {
  constructor() {
    super(Shift, "Shift");
  }

  protected buildTenantFilter(ctx: ITenantContext) {
    if (ctx.role === USER_ROLES.SUPER_ADMIN) {
      return {} as any;
    }

    if (!ctx.tenantId) {
      throw new ForbiddenError("Tenant context is required for this operation");
    }

    const filter: QueryFilter<IShift> = {
      company: ctx.tenantId,
      isDeleted: false,
    } as QueryFilter<IShift>;

    // Company admin should only see company-level shifts.
    // Branch-specific shifts stay with the branch dashboard.
    if (ctx.role === USER_ROLES.ADMIN) {
      (filter as any).branch = null;
      return filter;
    }

    if (ctx.branchId && BRANCH_SCOPED_ROLES.has(ctx.role)) {
      filter.branch = ctx.branchId as any;
    }

    return filter;
  }

  async findByName(
    ctx: ITenantContext,
    name: string,
    excludeId?: string | Types.ObjectId
  ): Promise<IShift | null> {
    const filter: QueryFilter<IShift> = {
      name,
    } as QueryFilter<IShift>;

    if (excludeId) {
      (filter as any)._id = { $ne: new Types.ObjectId(excludeId.toString()) };
    }

    return this.findOne(ctx, filter);
  }

  async findByCode(
    ctx: ITenantContext,
    code: string,
    excludeId?: string | Types.ObjectId
  ): Promise<IShift | null> {
    const filter: QueryFilter<IShift> = {
      code,
    } as QueryFilter<IShift>;

    if (excludeId) {
      (filter as any)._id = { $ne: new Types.ObjectId(excludeId.toString()) };
    }

    return this.findOne(ctx, filter);
  }

  async unsetDefault(ctx: ITenantContext): Promise<void> {
    const scoped = this.scopedFilter(ctx);
    await this.model.updateMany(scoped, { $set: { isDefault: false } }).exec();
  }

  async findDropdown(
    ctx: ITenantContext,
    filter: QueryFilter<IShift> = {}
  ): Promise<IShift[]> {
    const scoped = this.scopedFilter(ctx, filter);
    return this.model
      .find(scoped)
      .select("name code startTime endTime isNightShift")
      .sort({ name: 1 })
      .limit(1000)
      .lean<IShift[]>()
      .exec();
  }
}

