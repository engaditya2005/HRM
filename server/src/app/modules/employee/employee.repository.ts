import { Types } from "mongoose";
import type { QueryFilter } from "mongoose";
import { BaseRepository } from "../../../shared/base.repository";
import {
  DEFAULT_PAGINATION,
  IPaginationOptions,
} from "../../../shared/interfaces/pagination.interface";
import { IEmployeeListFilter } from "./employee.types";
import { ITenantContext } from "../../../shared/interfaces/tenant-context.interface";
import Employee from "./employee.model";
import type { IEmployeeDocument } from "./employee.types";
import { USER_ROLES } from "../../../shared/constants/roles.constant";

export class EmployeeRepository extends BaseRepository<IEmployeeDocument> {
  constructor() {
    super(Employee, "Employee");
  } 

  async findWithFilters(
    ctx: ITenantContext,
    filters: IEmployeeListFilter,
    pagination: IPaginationOptions
  ) {
    const query: QueryFilter<IEmployeeDocument> = {};

    if (filters.branch) {
      query.branch = new Types.ObjectId(filters.branch);
    } else if (ctx.role === USER_ROLES.ADMIN) {
      query.branch = null;
    }

    // Department access restriction: if admin has limited department access, apply it
    if (!ctx.allDepartmentsAccess && ctx.accessibleDepartments && ctx.accessibleDepartments.length > 0) {
      // If a specific department filter is also passed, intersect it
      if (filters.department) {
        const requestedDept = new Types.ObjectId(filters.department);
        const hasAccess = ctx.accessibleDepartments.some(
          (d) => d.toString() === requestedDept.toString()
        );
        // If requested department is not in accessible list, return empty
        query.department = hasAccess ? requestedDept : { $in: [] } as any;
      } else {
        query.department = { $in: ctx.accessibleDepartments as Types.ObjectId[] };
      }
    } else if (filters.department) {
      query.department = new Types.ObjectId(filters.department);
    }

    if (filters.designation) {
      query.designation = new Types.ObjectId(filters.designation);
    }
    if (filters.employmentType) {
      query.employmentType = filters.employmentType;
    }
    if (filters.isActive !== undefined) {
      query.isActive = filters.isActive;
    }
    if (filters.isOfferAccepted !== undefined) {
      query.isOfferAccepted = filters.isOfferAccepted;
    }

    const paginatedResult = await this.findPaginated(
      ctx,
      query,
      {
        ...DEFAULT_PAGINATION,
        ...pagination,
        searchFields: ["firstName", "lastName", "employeeId", "email", "phone"],
      },
      ["branch", "department", "designation"]
    );

    const scopedQuery = this.scopedFilter(ctx, query);
    if (pagination.search) {
      const searchRegex = new RegExp(pagination.search, "i");
      const searchFields = ["firstName", "lastName", "employeeId", "email", "phone"];
      (scopedQuery as any).$or = searchFields.map((field) => ({
        [field]: searchRegex,
      }));
    }

    const today = new Date();
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999);

    const [activeCount, fullTimeCount, newThisMonthCount] = await Promise.all([
      this.model.countDocuments({ ...scopedQuery, isActive: true, isOfferAccepted: true }),
      this.model.countDocuments({ ...scopedQuery, employmentType: { $in: ["Full-Time", "full-time"] } }),
      this.model.countDocuments({ ...scopedQuery, createdAt: { $gte: startOfMonth, $lte: endOfMonth } }),
    ]);

    return {
      ...paginatedResult,
      stats: {
        active: activeCount,
        fullTime: fullTimeCount,
        newThisMonth: newThisMonthCount,
      },
    };
  }


  async findLatestEmployeeId(ctx: ITenantContext): Promise<string | null> {
    // Search ALL employees of this company INCLUDING deleted ones
    // so we never re-generate an ID that already exists
    const filter: any = {};
    if (ctx.tenantId) filter.company = ctx.tenantId;

    const year = new Date().getFullYear().toString().slice(-2);
    const prefix = `EMP${year}`;
    filter.employeeId = new RegExp(`^${prefix}`);

    const all = await this.model
      .find(filter)
      .select("employeeId")
      .lean()
      .exec();

    if (!all.length) return null;

    const nums = all
      .map((e) => parseInt((e.employeeId || "").replace(prefix, ""), 10))
      .filter((n) => !isNaN(n));

    if (!nums.length) return null;

    const max = Math.max(...nums);
    return `${prefix}${max.toString().padStart(4, "0")}`;
  }

  async findByEmail(
    ctx: ITenantContext,
    email: string
  ): Promise<IEmployeeDocument | null> {
    return this.findOne(ctx, { email });
  }

  async getActiveIdsByBranch(
    ctx: ITenantContext,
    branchId: Types.ObjectId
  ): Promise<Types.ObjectId[]> {
    const filter = this.scopedFilter(ctx, {
      branch: branchId,
      isActive: true,
    });

    const docs = await this.model
      .find(filter)
      .select("_id")
      .lean()
      .exec();

    return docs.map((d) => d._id as Types.ObjectId);
  }

  async countByDepartment(
    ctx: ITenantContext
  ): Promise<Array<{ department: Types.ObjectId; count: number }>> {
    const filter = this.buildTenantFilter(ctx);

    return this.model
      .aggregate<{ department: Types.ObjectId; count: number }>([
        { $match: { ...filter, isActive: true, isDeleted: false } },
        { $group: { _id: "$department", count: { $sum: 1 } } },
        { $project: { department: "$_id", count: 1, _id: 0 } },
        { $sort: { count: -1 } },
      ])
      .exec();
  }
}
