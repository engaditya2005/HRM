"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TenantService = void 0;
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
const tenant_model_1 = __importDefault(require("./tenant.model"));
const user_model_1 = __importDefault(require("../user/user.model"));
const user_service_1 = require("../user/user.service");
const branch_model_1 = __importDefault(require("../branch/branch.model"));
const department_model_1 = __importDefault(require("../department/department.model"));
const designation_model_1 = __importDefault(require("../designation/designation.model"));
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const roles_constant_1 = require("shared/constants/roles.constant");
class TenantService {
    async generateUniqueTenantCode(name) {
        const base = (name || "TEN")
            .replace(/[^a-zA-Z0-9]/g, "")
            .toUpperCase()
            .slice(0, 6) || "TEN";
        for (let i = 0; i < 20; i += 1) {
            const random = Math.floor(1000 + Math.random() * 9000);
            const code = `${base}${random}`;
            const exists = await tenant_model_1.default.exists({ code });
            if (!exists)
                return code;
        }
        throw new AppError_1.default(axios_1.HttpStatusCode.InternalServerError, "Request Failed", "Unable to generate unique tenant code, please try again");
    }
    async createTenant(ctx, payload) {
        if (ctx.role !== roles_constant_1.USER_ROLES.SUPER_ADMIN) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Only SUPER_ADMIN can create tenants");
        }
        const { adminName, adminRole, adminEmail, adminPassword, code, ...tenantData } = payload;
        const finalCode = (code === null || code === void 0 ? void 0 : code.toUpperCase())
            ? code.toUpperCase()
            : await this.generateUniqueTenantCode(payload.name || "TEN");
        const existingTenant = await tenant_model_1.default.findOne({ code: finalCode }).lean().exec();
        if (existingTenant) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Tenant with this code already exists!");
        }
        const existingAdmin = await user_model_1.default.findOne({
            email: adminEmail.toLowerCase(),
            isDeleted: false,
        })
            .select("_id")
            .lean()
            .exec();
        if (existingAdmin) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "User with this admin email already exists!");
        }
        const tenant = await tenant_model_1.default.create({
            ...tenantData,
            email: adminEmail.toLowerCase(),
            code: finalCode,
            createdBy: ctx.userId,
        });
        try {
            await user_model_1.default.create({
                name: adminName,
                email: adminEmail.toLowerCase(),
                password: adminPassword,
                role: adminRole,
                company: tenant._id,
            });
        }
        catch (error) {
            await tenant_model_1.default.findByIdAndDelete(tenant._id).exec();
            throw error;
        }
        return tenant.toObject();
    }
    async listTenants(ctx, filter = {}, query = { page: 1, limit: 10 }) {
        if (ctx.role !== roles_constant_1.USER_ROLES.SUPER_ADMIN) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Only SUPER_ADMIN can list tenants");
        }
        const page = query.page || 1;
        const limit = query.limit || 10;
        const skip = (page - 1) * limit;
        const finalFilter = { ...filter, isDeleted: false };
        const tenants = await tenant_model_1.default.find(finalFilter)
            .select("-__v")
            .populate("createdBy", "name email")
            .limit(limit)
            .skip(skip)
            .sort({ createdAt: -1 })
            .lean()
            .exec();
        const total = await tenant_model_1.default.countDocuments(finalFilter).exec();
        return {
            tenants,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    }
    async getTenantById(ctx, id) {
        if (ctx.role !== roles_constant_1.USER_ROLES.SUPER_ADMIN) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
        }
        const tenant = await tenant_model_1.default.findById(id)
            .select("-__v")
            .populate("createdBy", "name email")
            .lean()
            .exec();
        if (!tenant || tenant.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Tenant not found!");
        }
        return tenant;
    }
    async getMyTenant(ctx) {
        if (!ctx.tenantId) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Tenant is required for this user");
        }
        const tenant = await tenant_model_1.default.findById(ctx.tenantId)
            .select("-__v")
            .populate("createdBy", "name email")
            .lean()
            .exec();
        if (!tenant || tenant.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Tenant not found!");
        }
        return tenant;
    }
    async updateTenant(ctx, id, payload) {
        if (ctx.role !== roles_constant_1.USER_ROLES.SUPER_ADMIN) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
        }
        const { adminName, adminRole, adminEmail, adminPassword, ...tenantPayload } = payload;
        if (tenantPayload.code) {
            const existingTenant = await tenant_model_1.default.findOne({
                code: tenantPayload.code.toUpperCase(),
                _id: { $ne: id },
            })
                .select("_id")
                .lean()
                .exec();
            if (existingTenant) {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Tenant with this code already exists!");
            }
            tenantPayload.code = tenantPayload.code.toUpperCase();
        }
        if (adminRole && adminRole !== "ADMIN") {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Admin role must be ADMIN");
        }
        const adminUpdates = {};
        if (adminName)
            adminUpdates.name = adminName.trim();
        if (adminPassword)
            adminUpdates.password = adminPassword;
        const needsAdminUpdate = Object.keys(adminUpdates).length > 0 || Boolean(adminEmail);
        if (needsAdminUpdate) {
            const tenantAdminUser = await user_model_1.default.findOne({
                company: id,
                role: "ADMIN",
                isDeleted: false,
            })
                .select("_id email")
                .lean()
                .exec();
            if (!tenantAdminUser) {
                throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Tenant admin user not found!");
            }
            if (adminEmail) {
                const normalizedEmail = adminEmail.toLowerCase();
                const existingUser = await user_model_1.default.findOne({
                    email: normalizedEmail,
                    _id: { $ne: tenantAdminUser._id },
                    isDeleted: false,
                })
                    .select("_id")
                    .lean()
                    .exec();
                if (existingUser) {
                    throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "User with this admin email already exists!");
                }
                adminUpdates.email = normalizedEmail;
                tenantPayload.email = normalizedEmail;
            }
            await user_service_1.UserService.updateUser(tenantAdminUser._id, adminUpdates);
        }
        const tenant = await tenant_model_1.default.findByIdAndUpdate(id, tenantPayload, { new: true })
            .select("-__v")
            .populate("createdBy", "name email")
            .lean()
            .exec();
        if (!tenant) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Tenant not found!");
        }
        return tenant;
    }
    async updateMyTenant(ctx, payload) {
        if (!ctx.tenantId) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Tenant is required for this user");
        }
        const tenant = await tenant_model_1.default.findByIdAndUpdate(ctx.tenantId, payload, { new: true })
            .select("-__v")
            .lean()
            .exec();
        if (!tenant) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Tenant not found!");
        }
        return tenant;
    }
    async deleteTenant(ctx, id) {
        if (ctx.role !== roles_constant_1.USER_ROLES.SUPER_ADMIN) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
        }
        const tenant = await tenant_model_1.default.findByIdAndUpdate(id, { isDeleted: true }, { new: true })
            .lean()
            .exec();
        if (!tenant) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Tenant not found!");
        }
        await Promise.all([
            branch_model_1.default.updateMany({ company: id }, { isDeleted: true }).exec(),
            user_model_1.default.updateMany({ company: id }, { isDeleted: true }).exec(),
            department_model_1.default.updateMany({ company: id }, { isDeleted: true }).exec(),
            designation_model_1.default.updateMany({ company: id }, { isDeleted: true }).exec(),
            employee_model_1.default.updateMany({ company: id }, { isDeleted: true }).exec(),
        ]);
        return tenant;
    }
    async toggleTenantStatus(ctx, id, isActive) {
        if (ctx.role !== roles_constant_1.USER_ROLES.SUPER_ADMIN) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
        }
        const tenant = await tenant_model_1.default.findByIdAndUpdate(id, { isActive }, { new: true })
            .select("-__v")
            .lean()
            .exec();
        if (!tenant || tenant.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Tenant not found!");
        }
        return tenant;
    }
    async countTenants(ctx, filter = {}) {
        if (ctx.role !== roles_constant_1.USER_ROLES.SUPER_ADMIN) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
        }
        return tenant_model_1.default.countDocuments({ ...filter, isDeleted: false }).exec();
    }
}
exports.TenantService = TenantService;
