"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShiftService = void 0;
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
const roles_constant_1 = require("../../../shared/constants/roles.constant");
const shift_repository_1 = require("./shift.repository");
class ShiftService {
    static async createShift(ctx, payload) {
        var _a;
        if (ctx.role === roles_constant_1.USER_ROLES.SUPER_ADMIN) {
            if (!payload.company) {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Tenant is required");
            }
        }
        else if (!ctx.tenantId) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Tenant context is required");
        }
        const shiftPayload = { ...payload };
        if (ctx.role === roles_constant_1.USER_ROLES.ADMIN) {
            delete shiftPayload.branch;
        }
        else if (ctx.branchId) {
            shiftPayload.branch = ctx.branchId;
        }
        const code = (_a = shiftPayload.code) === null || _a === void 0 ? void 0 : _a.toUpperCase();
        const existingName = shiftPayload.name
            ? await this.repo.findByName(ctx, shiftPayload.name)
            : null;
        if (existingName) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Shift with this name already exists!");
        }
        const existingCode = code ? await this.repo.findByCode(ctx, code) : null;
        if (existingCode) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Shift with this code already exists!");
        }
        if (shiftPayload.isDefault) {
            await this.repo.unsetDefault(ctx);
        }
        const shift = await this.repo.create(ctx, {
            ...shiftPayload,
            code,
            createdBy: ctx.userId,
        });
        return shift;
    }
    static async getAllShifts(ctx, filter = {}, query = { page: 1, limit: 10 }) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const result = await this.repo.findPaginated(ctx, filter, {
            page,
            limit,
            searchFields: ["name", "code"],
        }, ["company", "branch"]);
        return {
            shifts: result.data,
            total: result.pagination.total,
            page: result.pagination.page,
            totalPages: result.pagination.totalPages,
        };
    }
    static async getShiftById(ctx, _id) {
        const shift = await this.repo.findById(ctx, _id, ["company", "branch"]);
        if (!shift) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Shift not found!");
        }
        return shift;
    }
    static async updateShift(ctx, _id, payload) {
        const shiftPayload = { ...payload };
        if (ctx.role === roles_constant_1.USER_ROLES.ADMIN) {
            delete shiftPayload.branch;
        }
        else if (ctx.branchId) {
            shiftPayload.branch = ctx.branchId;
        }
        const existingShift = await this.getShiftById(ctx, _id);
        if (shiftPayload.name) {
            const duplicateName = await this.repo.findByName(ctx, shiftPayload.name, _id);
            if (duplicateName) {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Shift with this name already exists!");
            }
        }
        if (shiftPayload.code) {
            const nextCode = shiftPayload.code.toUpperCase();
            const duplicateCode = await this.repo.findByCode(ctx, nextCode, _id);
            if (duplicateCode) {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Shift with this code already exists!");
            }
            shiftPayload.code = nextCode;
        }
        if (shiftPayload.isDefault) {
            await this.repo.unsetDefault(ctx);
        }
        const updated = await this.repo.updateById(ctx, _id, shiftPayload);
        if (!updated)
            return existingShift;
        // Keep response shape consistent with previous controller/service.
        const hydrated = await this.repo.findById(ctx, _id, ["company", "branch"]);
        return hydrated !== null && hydrated !== void 0 ? hydrated : updated;
    }
    static async deleteShift(ctx, _id) {
        const deleted = await this.repo.softDelete(ctx, _id);
        if (!deleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Shift not found!");
        }
        return deleted;
    }
    static async toggleShiftStatus(ctx, _id, isActive) {
        const updated = await this.repo.updateById(ctx, _id, { isActive });
        if (!updated) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Shift not found!");
        }
        return updated;
    }
    static async getShiftDropdown(ctx, filter) {
        const finalFilter = {
            ...filter,
            isActive: true,
        };
        return this.repo.findDropdown(ctx, finalFilter);
    }
}
exports.ShiftService = ShiftService;
ShiftService.repo = new shift_repository_1.ShiftRepository();
