"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmployeeRepository = void 0;
const mongoose_1 = require("mongoose");
const base_repository_1 = require("../../../shared/base.repository");
const pagination_interface_1 = require("../../../shared/interfaces/pagination.interface");
const employee_model_1 = __importDefault(require("./employee.model"));
const roles_constant_1 = require("../../../shared/constants/roles.constant");
class EmployeeRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(employee_model_1.default, "Employee");
    }
    async findWithFilters(ctx, filters, pagination) {
        const query = {};
        if (filters.branch) {
            query.branch = new mongoose_1.Types.ObjectId(filters.branch);
        }
        else if (ctx.role === roles_constant_1.USER_ROLES.ADMIN) {
            query.branch = null;
        }
        if (filters.department) {
            query.department = new mongoose_1.Types.ObjectId(filters.department);
        }
        if (filters.designation) {
            query.designation = new mongoose_1.Types.ObjectId(filters.designation);
        }
        if (filters.employmentType) {
            query.employmentType = filters.employmentType;
        }
        if (filters.isActive !== undefined) {
            query.isActive = filters.isActive;
        }
        return this.findPaginated(ctx, query, {
            ...pagination_interface_1.DEFAULT_PAGINATION,
            ...pagination,
            searchFields: ["firstName", "lastName", "employeeId", "email", "phone"],
        }, ["branch", "department", "designation"]);
    }
    async findLatestEmployeeId(ctx) {
        // Search ALL employees of this company INCLUDING deleted ones
        // so we never re-generate an ID that already exists
        const filter = {};
        if (ctx.tenantId)
            filter.company = ctx.tenantId;
        const year = new Date().getFullYear().toString().slice(-2);
        const prefix = `EMP${year}`;
        filter.employeeId = new RegExp(`^${prefix}`);
        const all = await this.model
            .find(filter)
            .select("employeeId")
            .lean()
            .exec();
        if (!all.length)
            return null;
        const nums = all
            .map((e) => parseInt((e.employeeId || "").replace(prefix, ""), 10))
            .filter((n) => !isNaN(n));
        if (!nums.length)
            return null;
        const max = Math.max(...nums);
        return `${prefix}${max.toString().padStart(4, "0")}`;
    }
    async findByEmail(ctx, email) {
        return this.findOne(ctx, { email });
    }
    async getActiveIdsByBranch(ctx, branchId) {
        const filter = this.scopedFilter(ctx, {
            branch: branchId,
            isActive: true,
        });
        const docs = await this.model
            .find(filter)
            .select("_id")
            .lean()
            .exec();
        return docs.map((d) => d._id);
    }
    async countByDepartment(ctx) {
        const filter = this.buildTenantFilter(ctx);
        return this.model
            .aggregate([
            { $match: { ...filter, isActive: true, isDeleted: false } },
            { $group: { _id: "$department", count: { $sum: 1 } } },
            { $project: { department: "$_id", count: 1, _id: 0 } },
            { $sort: { count: -1 } },
        ])
            .exec();
    }
}
exports.EmployeeRepository = EmployeeRepository;
