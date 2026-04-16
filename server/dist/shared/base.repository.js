"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseRepository = void 0;
const mongoose_1 = require("mongoose");
const pagination_interface_1 = require("./interfaces/pagination.interface");
const roles_constant_1 = require("./constants/roles.constant");
const not_found_error_1 = require("../core/errors/not-found.error");
const forbidden_error_1 = require("../core/errors/forbidden.error");
class BaseRepository {
    constructor(model, modelName) {
        this.model = model;
        this.modelName = modelName;
    }
    buildTenantFilter(ctx) {
        if (ctx.role === roles_constant_1.USER_ROLES.SUPER_ADMIN) {
            return {};
        }
        if (!ctx.tenantId) {
            throw new forbidden_error_1.ForbiddenError("Tenant context is required for this operation");
        }
        const filter = {
            company: ctx.tenantId,
            isDeleted: false,
        };
        if (ctx.branchId && roles_constant_1.BRANCH_SCOPED_ROLES.has(ctx.role)) {
            filter.branch = ctx.branchId;
        }
        if (!ctx.allDepartmentsAccess && ctx.accessibleDepartments.length > 0) {
            filter.department = {
                $in: ctx.accessibleDepartments,
            };
        }
        return filter;
    }
    scopedFilter(ctx, userFilter = {}) {
        const tenantFilter = this.buildTenantFilter(ctx);
        return { ...userFilter, ...tenantFilter };
    }
    async findById(ctx, id, populate) {
        const filter = this.scopedFilter(ctx, {
            _id: new mongoose_1.Types.ObjectId(id.toString()),
        });
        let query = this.model.findOne(filter);
        if (populate) {
            const fields = Array.isArray(populate) ? populate : [populate];
            for (const field of fields) {
                query = query.populate(field);
            }
        }
        return query.lean().exec();
    }
    async findOne(ctx, filter, populate) {
        const scoped = this.scopedFilter(ctx, filter);
        let query = this.model.findOne(scoped);
        if (populate) {
            const fields = Array.isArray(populate) ? populate : [populate];
            for (const field of fields) {
                query = query.populate(field);
            }
        }
        return query.lean().exec();
    }
    async findMany(ctx, filter = {}, options = {}) {
        const scoped = this.scopedFilter(ctx, filter);
        return this.model
            .find(scoped)
            .sort(options.sort || { createdAt: -1 })
            .limit(options.limit || 1000)
            .lean()
            .exec();
    }
    async findPaginated(ctx, filter = {}, pagination = pagination_interface_1.DEFAULT_PAGINATION, populate) {
        const { page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc", search, searchFields, } = pagination;
        const scoped = this.scopedFilter(ctx, filter);
        if (search && searchFields && searchFields.length > 0) {
            const searchRegex = new RegExp(search, "i");
            scoped.$or = searchFields.map((field) => ({
                [field]: searchRegex,
            }));
        }
        const skip = (page - 1) * limit;
        const sort = {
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
                return query.lean().exec();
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
    async create(ctx, data) {
        const tenantData = this.injectTenantOnCreate(ctx, data);
        const doc = new this.model(tenantData);
        const saved = await doc.save();
        return saved.toObject();
    }
    async createMany(ctx, items) {
        const tenantItems = items.map((item) => this.injectTenantOnCreate(ctx, item));
        const docs = await this.model.insertMany(tenantItems);
        return docs.map((d) => d.toObject());
    }
    async updateById(ctx, id, data) {
        const filter = this.scopedFilter(ctx, {
            _id: new mongoose_1.Types.ObjectId(id.toString()),
        });
        const safeData = { ...data };
        delete safeData.company;
        delete safeData._id;
        return this.model
            .findOneAndUpdate(filter, { $set: safeData }, {
            new: true,
            runValidators: true,
        })
            .lean()
            .exec();
    }
    async softDelete(ctx, id) {
        const filter = this.scopedFilter(ctx, {
            _id: new mongoose_1.Types.ObjectId(id.toString()),
        });
        return this.model
            .findOneAndUpdate(filter, {
            $set: {
                isDeleted: true,
                deletedAt: new Date(),
                deletedBy: ctx.userId,
                isActive: false,
            },
        }, { new: true })
            .lean()
            .exec();
    }
    async count(ctx, filter = {}) {
        const scoped = this.scopedFilter(ctx, filter);
        return this.model.countDocuments(scoped).exec();
    }
    async exists(ctx, filter) {
        const scoped = this.scopedFilter(ctx, filter);
        const doc = await this.model.exists(scoped);
        return !!doc;
    }
    injectTenantOnCreate(ctx, data) {
        const injected = { ...data };
        if (ctx.role !== roles_constant_1.USER_ROLES.SUPER_ADMIN) {
            if (!ctx.tenantId) {
                throw new forbidden_error_1.ForbiddenError("Cannot create records without tenant context");
            }
            injected.company = ctx.tenantId;
        }
        if (ctx.branchId && !injected.branch) {
            injected.branch = ctx.branchId;
        }
        return injected;
    }
    async findByIdOrFail(ctx, id, populate) {
        const doc = await this.findById(ctx, id, populate);
        if (!doc) {
            throw new not_found_error_1.NotFoundError(`${this.modelName} with id '${id}' not found`);
        }
        return doc;
    }
}
exports.BaseRepository = BaseRepository;
