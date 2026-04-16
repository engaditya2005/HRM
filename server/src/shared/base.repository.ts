import {
  Model,
  Document,
  QueryFilter,
  UpdateQuery,
  QueryOptions,
  Types,
  startSession,
} from "mongoose";
import { IBaseRepository } from "./interfaces/repository.interface";
import {
  ITenantContext,
  ITenantFilter,
} from "./interfaces/tenant-context.interface";
import {
  IPaginationOptions,
  IPaginatedResult,
  DEFAULT_PAGINATION,
} from "./interfaces/pagination.interface";
import { UserRole, USER_ROLES, BRANCH_SCOPED_ROLES } from "./constants/roles.constant";
import { NotFoundError } from "../core/errors/not-found.error";
import { ForbiddenError } from "../core/errors/forbidden.error";
import { logger } from "../core/utils/logger.util";

export abstract class BaseRepository<TDoc extends Document>
  implements IBaseRepository<TDoc>
{
  constructor(
    protected readonly model: Model<TDoc>,
    protected readonly modelName: string
  ) {}

  protected buildTenantFilter(ctx: ITenantContext): ITenantFilter {
    if (ctx.role === USER_ROLES.SUPER_ADMIN) {
      return {} as ITenantFilter;
    }

    if (!ctx.tenantId) {
      throw new ForbiddenError("Tenant context is required for this operation");
    }

    const filter: ITenantFilter = {
      company: ctx.tenantId,
      isDeleted: false,
    };

    if (ctx.branchId && BRANCH_SCOPED_ROLES.has(ctx.role)) {
      filter.branch = ctx.branchId;
    }

    if (!ctx.allDepartmentsAccess && ctx.accessibleDepartments.length > 0) {
      filter.department = {
        $in: ctx.accessibleDepartments as Types.ObjectId[],
      };
    }

    return filter;
  }

  protected scopedFilter(
    ctx: ITenantContext,
    userFilter: QueryFilter<TDoc> = {}
  ): QueryFilter<TDoc> {
    const tenantFilter = this.buildTenantFilter(ctx);
    return { ...userFilter, ...tenantFilter } as QueryFilter<TDoc>;
  }

  async findById(
    ctx: ITenantContext,
    id: Types.ObjectId | string,
    populate?: string | string[]
  ): Promise<TDoc | null> {
    const filter = this.scopedFilter(ctx, {
      _id: new Types.ObjectId(id.toString()),
    } as QueryFilter<TDoc>);

    let query = this.model.findOne(filter);

    if (populate) {
      const fields = Array.isArray(populate) ? populate : [populate];
      for (const field of fields) {
        query = query.populate(field);
      }
    }

    return query.lean<TDoc>().exec();
  }

  async findOne(
    ctx: ITenantContext,
    filter: QueryFilter<TDoc>,
    populate?: string | string[]
  ): Promise<TDoc | null> {
    const scoped = this.scopedFilter(ctx, filter);
    let query = this.model.findOne(scoped);

    if (populate) {
      const fields = Array.isArray(populate) ? populate : [populate];
      for (const field of fields) {
        query = query.populate(field);
      }
    }

    return query.lean<TDoc>().exec();
  }

  async findMany(
    ctx: ITenantContext,
    filter: QueryFilter<TDoc> = {},
    options: QueryOptions = {}
  ): Promise<TDoc[]> {
    const scoped = this.scopedFilter(ctx, filter);
    return this.model
      .find(scoped)
      .sort(options.sort || { createdAt: -1 })
      .limit(options.limit || 1000)
      .lean<TDoc[]>()
      .exec();
  }

  async findPaginated(
    ctx: ITenantContext,
    filter: QueryFilter<TDoc> = {},
    pagination: IPaginationOptions = DEFAULT_PAGINATION,
    populate?: string | string[]
  ): Promise<IPaginatedResult<TDoc>> {
    const {
      page = 1,
      limit = 20,
      sortBy = "createdAt",
      sortOrder = "desc",
      search,
      searchFields,
    } = pagination;

    const scoped = this.scopedFilter(ctx, filter);

    if (search && searchFields && searchFields.length > 0) {
      const searchRegex = new RegExp(search, "i");
      (scoped as any).$or = searchFields.map((field) => ({
        [field]: searchRegex,
      }));
    }

    const skip = (page - 1) * limit;
    const sort: Record<string, 1 | -1> = {
      [sortBy]: sortOrder === "asc" ? 1 : -1,
    };

    const [total, data] = await Promise.all([
      this.model.countDocuments(scoped).exec(),
      (() => {
        let query = this.model
          .find(scoped)
          .sort(sort)
          .skip(skip)
          .limit(limit);

        if (populate) {
          const fields = Array.isArray(populate) ? populate : [populate];
          for (const field of fields) {
            query = query.populate(field);
          }
        }

        return query.lean<TDoc[]>().exec();
      })(),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async create(ctx: ITenantContext, data: Partial<TDoc>): Promise<TDoc> {
    const tenantData = this.injectTenantOnCreate(ctx, data);
    const doc = new this.model(tenantData);
    const saved = await doc.save();
    return saved.toObject() as TDoc;
  }

  async createMany(ctx: ITenantContext, items: Partial<TDoc>[]): Promise<TDoc[]> {
    const tenantItems = items.map((item) =>
      this.injectTenantOnCreate(ctx, item)
    );
    const docs = await this.model.insertMany(tenantItems);
    return docs.map((d) => (d as any).toObject()) as TDoc[];
  }

  async updateById(
    ctx: ITenantContext,
    id: Types.ObjectId | string,
    data: Partial<TDoc>
  ): Promise<TDoc | null> {
    const filter = this.scopedFilter(ctx, {
      _id: new Types.ObjectId(id.toString()),
    } as QueryFilter<TDoc>);

    const safeData = { ...data } as any;
    delete safeData.company;
    delete safeData._id;

    return this.model
      .findOneAndUpdate(filter, { $set: safeData } as UpdateQuery<TDoc>, {
        new: true,
        runValidators: true,
      })
      .lean<TDoc>()
      .exec();
  }

  async softDelete(
    ctx: ITenantContext,
    id: Types.ObjectId | string
  ): Promise<TDoc | null> {
    const filter = this.scopedFilter(ctx, {
      _id: new Types.ObjectId(id.toString()),
    } as QueryFilter<TDoc>);

    return this.model
      .findOneAndUpdate(
        filter,
        {
          $set: {
            isDeleted: true,
            deletedAt: new Date(),
            deletedBy: ctx.userId,
            isActive: false,
          },
        } as UpdateQuery<TDoc>,
        { new: true }
      )
      .lean<TDoc>()
      .exec();
  }

  async count(
    ctx: ITenantContext,
    filter: QueryFilter<TDoc> = {}
  ): Promise<number> {
    const scoped = this.scopedFilter(ctx, filter);
    return this.model.countDocuments(scoped).exec();
  }

  async exists(
    ctx: ITenantContext,
    filter: QueryFilter<TDoc>
  ): Promise<boolean> {
    const scoped = this.scopedFilter(ctx, filter);
    const doc = await this.model.exists(scoped);
    return !!doc;
  }

  private injectTenantOnCreate(
    ctx: ITenantContext,
    data: Partial<TDoc>
  ): Partial<TDoc> {
    const injected = { ...data } as any;

    if (ctx.role !== USER_ROLES.SUPER_ADMIN) {
      if (!ctx.tenantId) {
        throw new ForbiddenError(
          "Cannot create records without tenant context"
        );
      }
      injected.company = ctx.tenantId;
    }

    if (ctx.branchId && !injected.branch) {
      injected.branch = ctx.branchId;
    }

    return injected;
  }

  async findByIdOrFail(
    ctx: ITenantContext,
    id: Types.ObjectId | string,
    populate?: string | string[]
  ): Promise<TDoc> {
    const doc = await this.findById(ctx, id, populate);
    if (!doc) {
      throw new NotFoundError(
        `${this.modelName} with id '${id}' not found`
      );
    }
    return doc;
  }
}