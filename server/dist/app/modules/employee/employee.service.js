"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmployeeService = void 0;
const mongoose_1 = require("mongoose");
const cache_keys_1 = require("core/cache/cache.keys");
const invalidation_service_1 = require("core/cache/invalidation.service");
const event_bus_1 = require("core/events/event.bus");
const transaction_manager_1 = require("core/database/transaction.manager");
const conflict_error_1 = require("core/errors/conflict.error");
const not_found_error_1 = require("core/errors/not-found.error");
const logger_util_1 = require("core/utils/logger.util");
const user_model_1 = __importDefault(require("../user/user.model"));
const roles_constant_1 = require("shared/constants/roles.constant");
class EmployeeService {
    constructor(employeeRepo, cache) {
        this.employeeRepo = employeeRepo;
        this.cache = cache;
    }
    async createEmployee(ctx, input) {
        var _a;
        const existingEmail = await this.employeeRepo.findByEmail(ctx, input.email);
        if (existingEmail) {
            throw new conflict_error_1.ConflictError(`Employee with email '${input.email}' already exists`);
        }
        const employeeId = await this.generateEmployeeId(ctx);
        const gross = input.salary.basic +
            input.salary.hra +
            input.salary.conveyance +
            input.salary.medical +
            input.salary.special;
        const result = await (0, transaction_manager_1.withTransaction)(async (session) => {
            const employeeData = {
                employeeId,
                firstName: input.firstName,
                lastName: input.lastName,
                email: input.email,
                phone: input.phone,
                dateOfBirth: input.dateOfBirth
                    ? new Date(input.dateOfBirth)
                    : undefined,
                gender: input.gender,
                ...(input.branch
                    ? { branch: new mongoose_1.Types.ObjectId(input.branch) }
                    : {}),
                department: new mongoose_1.Types.ObjectId(input.department),
                designation: new mongoose_1.Types.ObjectId(input.designation),
                shift: input.shift ? new mongoose_1.Types.ObjectId(input.shift) : undefined,
                reportingManager: input.reportingManager
                    ? new mongoose_1.Types.ObjectId(input.reportingManager)
                    : undefined,
                dateOfJoining: new Date(input.dateOfJoining),
                employmentType: input.employmentType,
                salary: { ...input.salary, gross },
                bankDetails: input.bankDetails,
                address: input.address,
            };
            const employee = await this.employeeRepo.create(ctx, employeeData);
            if (input.createUserAccount && input.userPassword) {
                const user = new user_model_1.default({
                    name: `${input.firstName} ${input.lastName}`,
                    email: input.email,
                    password: input.userPassword,
                    phone: input.phone,
                    role: roles_constant_1.USER_ROLES.EMPLOYEE,
                    company: ctx.tenantId,
                    ...(input.branch
                        ? { branch: new mongoose_1.Types.ObjectId(input.branch) }
                        : {}),
                    employee: employee._id,
                });
                await user.save({ session });
                await this.employeeRepo.updateById(ctx, employee._id, {
                    user: user._id,
                });
            }
            return employee;
        });
        if (ctx.tenantId) {
            const invalidation = new invalidation_service_1.CacheInvalidationService(this.cache);
            await Promise.all([
                invalidation.invalidateModule(ctx.tenantId, "employee"),
                invalidation.invalidateModule(ctx.tenantId, "dashboard"),
            ]);
        }
        event_bus_1.eventBus.emit("employee:created", {
            employeeId: result._id,
            tenantId: ctx.tenantId,
            ...(input.branch
                ? { branchId: new mongoose_1.Types.ObjectId(input.branch) }
                : {}),
            employeeCode: employeeId,
        });
        logger_util_1.logger.info({
            employeeId: result._id.toString(),
            employeeCode: employeeId,
            tenant: (_a = ctx.tenantId) === null || _a === void 0 ? void 0 : _a.toString(),
        }, "Employee created");
        return result;
    }
    async getEmployeeById(ctx, id) {
        if (ctx.tenantId) {
            const cacheKey = cache_keys_1.CacheKeys.employee.byId(ctx.tenantId, id);
            const cached = await this.cache.get(cacheKey);
            if (cached)
                return cached;
        }
        const employee = await this.employeeRepo.findByIdOrFail(ctx, id, [
            "branch",
            "department",
            "designation",
            "shift",
            "reportingManager",
        ]);
        if (ctx.tenantId) {
            await this.cache.set(cache_keys_1.CacheKeys.employee.byId(ctx.tenantId, id), employee, 300);
        }
        return employee;
    }
    async getMyEmployee(ctx) {
        const employee = await this.employeeRepo.findOne(ctx, { user: ctx.userId }, ["branch", "department", "designation", "shift", "reportingManager"]);
        if (!employee) {
            throw new not_found_error_1.NotFoundError("Employee profile not found");
        }
        return employee;
    }
    async listEmployees(ctx, filters, pagination) {
        return this.employeeRepo.findWithFilters(ctx, filters, pagination);
    }
    async updateEmployee(ctx, id, input) {
        var _a, _b, _c, _d, _e;
        await this.employeeRepo.findByIdOrFail(ctx, id);
        const updateData = {};
        const flatFields = [
            "firstName",
            "lastName",
            "phone",
            "gender",
            "employmentType",
            "isActive",
        ];
        for (const field of flatFields) {
            if (input[field] !== undefined) {
                updateData[field] = input[field];
            }
        }
        if (input.department)
            updateData.department = new mongoose_1.Types.ObjectId(input.department);
        if (input.designation)
            updateData.designation = new mongoose_1.Types.ObjectId(input.designation);
        if (input.shift)
            updateData.shift = new mongoose_1.Types.ObjectId(input.shift);
        if (input.reportingManager)
            updateData.reportingManager = new mongoose_1.Types.ObjectId(input.reportingManager);
        if (input.dateOfBirth)
            updateData.dateOfBirth = new Date(input.dateOfBirth);
        if (input.salary) {
            for (const [key, value] of Object.entries(input.salary)) {
                if (value !== undefined) {
                    updateData[`salary.${key}`] = value;
                }
            }
            const current = await this.employeeRepo.findByIdOrFail(ctx, id);
            const merged = { ...current.salary, ...input.salary };
            updateData["salary.gross"] =
                ((_a = merged.basic) !== null && _a !== void 0 ? _a : 0) +
                    ((_b = merged.hra) !== null && _b !== void 0 ? _b : 0) +
                    ((_c = merged.conveyance) !== null && _c !== void 0 ? _c : 0) +
                    ((_d = merged.medical) !== null && _d !== void 0 ? _d : 0) +
                    ((_e = merged.special) !== null && _e !== void 0 ? _e : 0);
        }
        if (input.bankDetails) {
            for (const [key, value] of Object.entries(input.bankDetails)) {
                if (value !== undefined) {
                    updateData[`bankDetails.${key}`] = value;
                }
            }
        }
        if (input.address) {
            for (const [key, value] of Object.entries(input.address)) {
                if (value !== undefined) {
                    updateData[`address.${key}`] = value;
                }
            }
        }
        const updated = await this.employeeRepo.updateById(ctx, id, updateData);
        if (!updated) {
            throw new not_found_error_1.NotFoundError("Employee not found after update");
        }
        if (ctx.tenantId) {
            const invalidation = new invalidation_service_1.CacheInvalidationService(this.cache);
            await Promise.all([
                this.cache.del(cache_keys_1.CacheKeys.employee.byId(ctx.tenantId, id)),
                invalidation.invalidateModule(ctx.tenantId, "dashboard"),
            ]);
        }
        return updated;
    }
    async deleteEmployee(ctx, id) {
        // Find employee by _id + company only (bypass branch scoping for delete)
        const employeeFilter = { _id: new mongoose_1.Types.ObjectId(id), isDeleted: false };
        if (ctx.tenantId)
            employeeFilter.company = ctx.tenantId;
        const EmployeeModel = (await Promise.resolve().then(() => __importStar(require("./employee.model")))).default;
        const employee = await EmployeeModel.findOne(employeeFilter).lean();
        if (!employee) {
            throw new not_found_error_1.NotFoundError(`Employee with id '${id}' not found`);
        }
        // Soft-delete employee (no replica set = no transactions, run directly)
        await EmployeeModel.findByIdAndUpdate(id, { $set: { isDeleted: true, deletedAt: new Date(), isActive: false, deletedBy: ctx.userId } });
        if (employee.user) {
            await user_model_1.default.findByIdAndUpdate(employee.user, { isActive: false, isDeleted: true, deletedAt: new Date() });
        }
        if (ctx.tenantId) {
            const invalidation = new invalidation_service_1.CacheInvalidationService(this.cache);
            await Promise.all([
                invalidation.invalidateModule(ctx.tenantId, "employee"),
                invalidation.invalidateModule(ctx.tenantId, "dashboard"),
            ]);
            if (employee.user) {
                await this.cache.del(cache_keys_1.CacheKeys.user.byId(ctx.tenantId, employee.user.toString()));
            }
        }
        event_bus_1.eventBus.emit("employee:deactivated", {
            employeeId: employee._id,
            tenantId: ctx.tenantId,
            deactivatedBy: ctx.userId,
        });
    }
    async generateEmployeeId(ctx) {
        const year = new Date().getFullYear().toString().slice(-2);
        const prefix = `EMP${year}`;
        const latestId = await this.employeeRepo.findLatestEmployeeId(ctx);
        let nextNum = 1;
        if (latestId && latestId.startsWith(prefix)) {
            const currentNum = parseInt(latestId.replace(prefix, ""), 10);
            if (!isNaN(currentNum)) {
                nextNum = currentNum + 1;
            }
        }
        const padded = nextNum.toString().padStart(4, "0");
        const candidateId = `${prefix}${padded}`;
        const exists = await this.employeeRepo.exists(ctx, {
            employeeId: candidateId,
        });
        if (exists) {
            const retryPadded = (nextNum + 1).toString().padStart(4, "0");
            return `${prefix}${retryPadded}`;
        }
        return candidateId;
    }
    async getEmployeeCount(ctx) {
        if (!ctx.tenantId) {
            return this.employeeRepo.count(ctx, { isActive: true });
        }
        const countFilter = ctx.role === roles_constant_1.USER_ROLES.ADMIN
            ? { isActive: true, branch: null }
            : { isActive: true };
        return this.cache.getOrSet(cache_keys_1.CacheKeys.employee.count(ctx.tenantId), () => this.employeeRepo.count(ctx, countFilter), 600);
    }
}
exports.EmployeeService = EmployeeService;
