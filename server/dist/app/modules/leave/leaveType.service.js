"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeaveTypeService = void 0;
const leaveType_model_1 = __importDefault(require("./leaveType.model"));
const employeeLeaveBalance_model_1 = __importDefault(require("./employeeLeaveBalance.model"));
const branch_model_1 = __importDefault(require("../branch/branch.model"));
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
class LeaveTypeService {
    /* =============================
            CREATE LEAVE TYPE
       ============================= */
    static async createLeaveType(payload, createdBy) {
        var _a, _b, _c;
        // Check for duplicate code in the same company
        const existing = await leaveType_model_1.default.findOne({
            company: payload.company,
            code: (_a = payload.code) === null || _a === void 0 ? void 0 : _a.toUpperCase(),
            isDeleted: false,
        });
        if (existing) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", `Leave type with code '${(_b = payload.code) === null || _b === void 0 ? void 0 : _b.toUpperCase()}' already exists!`);
        }
        const leaveType = await leaveType_model_1.default.create({
            ...payload,
            code: (_c = payload.code) === null || _c === void 0 ? void 0 : _c.toUpperCase(),
            isAllBranches: payload.isAllBranches !== false, // default true
            createdBy,
        });
        // Auto-assign to all branches and employees
        await LeaveTypeService.assignLeaveTypeToEmployees(leaveType._id, leaveType);
        return leaveType;
    }
    /* =============================
       ASSIGN LEAVE TYPE TO EMPLOYEES
       when leave type is created/branches updated
       ============================= */
    static async assignLeaveTypeToEmployees(leaveTypeId, leaveType) {
        const year = new Date().getFullYear();
        let branchIds = [];
        if (leaveType.isAllBranches) {
            // Get all branches of the company
            const branches = await branch_model_1.default.find({
                company: leaveType.company,
                isDeleted: false,
                isActive: true,
            }).select("_id");
            branchIds = branches.map((b) => b._id);
        }
        else {
            branchIds = leaveType.applicableBranches;
        }
        // Get all active employees in those branches (or all company employees if isAllBranches)
        const employeeFilter = {
            company: leaveType.company,
            isDeleted: false,
            isActive: true,
        };
        if (!leaveType.isAllBranches && branchIds.length > 0) {
            employeeFilter.branch = { $in: branchIds };
        }
        const employees = await employee_model_1.default.find(employeeFilter).select("_id branch company");
        // Upsert a leave balance record for each employee
        for (const emp of employees) {
            await employeeLeaveBalance_model_1.default.findOneAndUpdate({
                employee: emp._id,
                leaveType: leaveTypeId,
                year,
            }, {
                $setOnInsert: {
                    employee: emp._id,
                    company: emp.company,
                    branch: emp.branch,
                    leaveType: leaveTypeId,
                    year,
                    totalLeaves: leaveType.totalLeaves,
                    usedLeaves: 0,
                    remainingLeaves: leaveType.totalLeaves,
                },
            }, { upsert: true, new: true });
        }
        return employees.length;
    }
    /* =============================
            GET ALL LEAVE TYPES
       ============================= */
    static async getAllLeaveTypes(filter, query = { page: 1, limit: 100 }) {
        const page = query.page || 1;
        const limit = query.limit || 100;
        const skip = (page - 1) * limit;
        const leaveTypes = await leaveType_model_1.default.find({ ...filter, isDeleted: false })
            .select("-__v")
            .populate("applicableBranches", "name code")
            .populate("createdBy", "name email")
            .limit(limit)
            .skip(skip)
            .sort({ createdAt: -1 })
            .lean();
        const total = await leaveType_model_1.default.countDocuments({ ...filter, isDeleted: false });
        return { leaveTypes, total, page, totalPages: Math.ceil(total / limit) };
    }
    /* =============================
            GET LEAVE TYPE BY ID
       ============================= */
    static async getLeaveTypeById(_id) {
        const leaveType = await leaveType_model_1.default.findById(_id)
            .select("-__v")
            .populate("applicableBranches", "name code")
            .populate("createdBy", "name email")
            .lean();
        if (!leaveType || leaveType.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Leave type not found!");
        }
        return leaveType;
    }
    /* =============================
            UPDATE LEAVE TYPE
       ============================= */
    static async updateLeaveType(_id, payload) {
        const existingLeaveType = await leaveType_model_1.default.findById(_id);
        if (!existingLeaveType) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Leave type not found!");
        }
        const leaveType = await leaveType_model_1.default.findByIdAndUpdate(_id, {
            ...payload,
            ...(payload.code ? { code: payload.code.toUpperCase() } : {}),
        }, { new: true, runValidators: true }).lean();
        if (!leaveType) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Leave type not found!");
        }
        // Only sync balances if totalLeaves actually changed
        if (payload.totalLeaves !== undefined && payload.totalLeaves !== existingLeaveType.totalLeaves) {
            const year = new Date().getFullYear();
            // Fetch and update each balance to avoid pipeline update errors in some environments
            // and to ensure all hooks/logic are applied correctly.
            const balances = await employeeLeaveBalance_model_1.default.find({ leaveType: _id, year });
            for (const balance of balances) {
                balance.totalLeaves = payload.totalLeaves;
                // recalculate remaining based on known used
                balance.remainingLeaves = Math.max(0, payload.totalLeaves - (balance.usedLeaves || 0));
                await balance.save();
            }
        }
        return leaveType;
    }
    /* =============================
            DELETE LEAVE TYPE (SOFT)
       ============================= */
    static async deleteLeaveType(_id) {
        const leaveType = await leaveType_model_1.default.findByIdAndUpdate(_id, { isDeleted: true }, { new: true }).lean();
        if (!leaveType) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Leave type not found!");
        }
        return leaveType;
    }
    /* =============================
       MANUALLY ASSIGN TO EMPLOYEES
       (can be re-triggered by admin)
       ============================= */
    static async manualAssign(_id) {
        const leaveType = await leaveType_model_1.default.findOne({ _id, isDeleted: false });
        if (!leaveType) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Leave type not found!");
        }
        const count = await LeaveTypeService.assignLeaveTypeToEmployees(leaveType._id, leaveType);
        return { assignedCount: count };
    }
}
exports.LeaveTypeService = LeaveTypeService;
