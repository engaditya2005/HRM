"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BranchService = void 0;
const branch_model_1 = __importDefault(require("./branch.model"));
const mongoose_1 = __importDefault(require("mongoose"));
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
const user_model_1 = __importDefault(require("../user/user.model"));
const user_service_1 = require("../user/user.service");
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const department_model_1 = __importDefault(require("../department/department.model"));
class BranchService {
    /* =============================
            CREATE BRANCH
       ============================= */
    static async createBranch(payload, createdBy) {
        var _a, _b;
        if (!payload.email) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Branch Admin Email is required!");
        }
        // Check if email is already taken by a user
        const existingUser = await user_model_1.default.findOne({ email: payload.email.toLowerCase(), isDeleted: false });
        if (existingUser) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Email is already in use by another user!");
        }
        // Check if branch code already exists for this company
        const existingBranch = await branch_model_1.default.findOne({
            company: payload.company,
            code: (_a = payload.code) === null || _a === void 0 ? void 0 : _a.toUpperCase(),
        });
        if (existingBranch) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Branch with this code already exists in this company!");
        }
        const branch = await branch_model_1.default.create({
            ...payload,
            code: (_b = payload.code) === null || _b === void 0 ? void 0 : _b.toUpperCase(),
            createdBy,
        });
        try {
            const branchAdminPayload = {
                name: payload.adminName || (payload.adminRole === "HR" ? `${payload.name} HR` : `${payload.name} Admin`),
                email: payload.email,
                password: payload.adminPassword || "Password@123",
                role: payload.adminRole || "JUNIOR_ADMIN",
                company: payload.company,
                branch: branch._id,
                permissions: payload.adminRole === "HR" ? (payload.permissions || []) : ["USERS", "EMPLOYEE", "ATTENDANCE", "LEAVE", "REGULARIZATION", "PAYROLL"],
                isActive: true,
            };
            await user_service_1.UserService.createNewUser(branchAdminPayload);
        }
        catch (error) {
            await branch_model_1.default.findByIdAndDelete(branch._id);
            throw error;
        }
        return branch;
    }
    /* =============================
            GET ALL BRANCHES
       ============================= */
    static async getAllBranches(filter = {}, query = { page: 1, limit: 10 }) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const skip = (page - 1) * limit;
        const finalFilter = { ...filter, isDeleted: false };
        const branches = await branch_model_1.default.find(finalFilter)
            .select("-__v")
            .populate("company", "name code")
            .populate("createdBy", "name email")
            .limit(limit)
            .skip(skip)
            .sort({ createdAt: -1 })
            .lean();
        const branchEmails = branches.map((b) => b.email).filter(Boolean);
        const users = await user_model_1.default.find({ email: { $in: branchEmails }, isDeleted: false })
            .select("email role")
            .lean();
        const roleMap = users.reduce((acc, user) => {
            if (user.email)
                acc[user.email.toLowerCase()] = user.role;
            return acc;
        }, {});
        const branchesWithRoles = branches.map((b) => ({
            ...b,
            adminRole: b.email ? (roleMap[b.email.toLowerCase()] || b.adminRole || "JUNIOR_ADMIN") : (b.adminRole || "JUNIOR_ADMIN"),
        }));
        const total = await branch_model_1.default.countDocuments(finalFilter);
        return {
            branches: branchesWithRoles,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    }
    /* =============================
            GET BRANCH BY ID
       ============================= */
    static async getBranchById(_id) {
        const branch = await branch_model_1.default.findById(_id)
            .select("-__v")
            .populate("company", "name code")
            .populate("createdBy", "name email")
            .lean();
        if (!branch || branch.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Branch not found!");
        }
        if (branch.email) {
            const user = await user_model_1.default.findOne({ email: branch.email.toLowerCase(), isDeleted: false })
                .select("role")
                .lean();
            if (user) {
                branch.adminRole = user.role;
            }
        }
        return branch;
    }
    /* =============================
            UPDATE BRANCH
       ============================= */
    static async updateBranch(_id, payload) {
        // If updating code, check uniqueness
        if (payload.code) {
            const existingBranch = await branch_model_1.default.findOne({
                company: payload.company,
                code: payload.code.toUpperCase(),
                _id: { $ne: _id },
            });
            if (existingBranch) {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Branch with this code already exists!");
            }
            payload.code = payload.code.toUpperCase();
        }
        const branch = await branch_model_1.default.findByIdAndUpdate(_id, payload, { new: true })
            .select("-__v")
            .populate("company", "name code")
            .lean();
        if (!branch) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Branch not found!");
        }
        return branch;
    }
    /* =============================
            DELETE BRANCH (SOFT)
       ============================= */
    static async deleteBranch(_id) {
        const session = await mongoose_1.default.startSession();
        session.startTransaction();
        try {
            const branch = await branch_model_1.default.findByIdAndUpdate(_id, { isDeleted: true }, { new: true, session }).lean();
            if (!branch) {
                throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Branch not found!");
            }
            // Soft delete all users in this branch
            await user_model_1.default.updateMany({ branch: _id, isDeleted: false }, { isDeleted: true }, { session });
            // Soft delete all employees in this branch
            await employee_model_1.default.updateMany({ branch: _id, isDeleted: false }, { isDeleted: true }, { session });
            // Soft delete all departments in this branch
            await department_model_1.default.updateMany({ branch: _id, isDeleted: false }, { isDeleted: true }, { session });
            await session.commitTransaction();
            return branch;
        }
        catch (error) {
            await session.abortTransaction();
            throw error;
        }
        finally {
            session.endSession();
        }
    }
    /* =============================
            TOGGLE BRANCH STATUS
       ============================= */
    static async toggleBranchStatus(_id, isActive) {
        const branch = await branch_model_1.default.findByIdAndUpdate(_id, { isActive }, { new: true })
            .select("-__v")
            .lean();
        if (!branch || branch.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Branch not found!");
        }
        return branch;
    }
    /* =============================
            GET BRANCHES BY COMPANY
       ============================= */
    static async getBranchesByCompany(companyId) {
        const branches = await branch_model_1.default.find({
            company: companyId,
            isDeleted: false,
            isActive: true,
        })
            .select("name code isHeadOffice")
            .lean();
        return branches;
    }
    /* =============================
            COUNT BRANCHES
       ============================= */
    static async countBranches(filter = {}) {
        return await branch_model_1.default.countDocuments({ ...filter, isDeleted: false });
    }
}
exports.BranchService = BranchService;
