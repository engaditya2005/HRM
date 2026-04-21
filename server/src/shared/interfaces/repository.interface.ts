import { Types, QueryFilter, QueryOptions } from "mongoose";
import { ITenantContext } from "./tenant-context.interface";
import { IPaginationOptions, IPaginatedResult } from "./pagination.interface";

export interface IBaseRepository<TDoc, TCreate = Partial<TDoc>, TUpdate = Partial<TDoc>> {
  findById(
    ctx: ITenantContext,
    id: Types.ObjectId | string,
    populate?: string | string[]
  ): Promise<TDoc | null>;

  findOne(
    ctx: ITenantContext,
    filter: QueryFilter<TDoc>,
    populate?: string | string[]
  ): Promise<TDoc | null>;

  findMany(
    ctx: ITenantContext,
    filter?: QueryFilter<TDoc>,
    options?: QueryOptions
  ): Promise<TDoc[]>;

  findPaginated(
    ctx: ITenantContext,
    filter: QueryFilter<TDoc>,
    pagination: IPaginationOptions,
    populate?: string | string[]
  ): Promise<IPaginatedResult<TDoc>>;

  create(ctx: ITenantContext, data: TCreate): Promise<TDoc>;

  createMany(ctx: ITenantContext, data: TCreate[]): Promise<TDoc[]>;

  updateById(
    ctx: ITenantContext,
    id: Types.ObjectId | string,
    data: TUpdate
  ): Promise<TDoc | null>;

  softDelete(
    ctx: ITenantContext,
    id: Types.ObjectId | string
  ): Promise<TDoc | null>;

  count(ctx: ITenantContext, filter?: QueryFilter<TDoc>): Promise<number>;

  exists(ctx: ITenantContext, filter: QueryFilter<TDoc>): Promise<boolean>;
}