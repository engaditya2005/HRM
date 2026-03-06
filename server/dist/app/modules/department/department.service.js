"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DepartmentService = void 0;
const department_model_1 = __importDefault(require("./department.model"));
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
class DepartmentService {
    /* =============================
            CREATE DEPARTMENT
       ============================= */
    static async createDepartment(payload, createdBy) {
        var _a, _b;
        const existingDept = await department_model_1.default.findOne({
            company: payload.company,
            code: (_a = payload.code) === null || _a === void 0 ? void 0 : _a.toUpperCase(),
        });
        if (existingDept) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Department with this code already exists!");
        }
        const department = await department_model_1.default.create({
            ...payload,
            code: (_b = payload.code) === null || _b === void 0 ? void 0 : _b.toUpperCase(),
            createdBy,
        });
        return department;
    }
    /* =============================
            GET ALL DEPARTMENTS
       ============================= */
    static async getAllDepartments(filter = {}, query = { page: 1, limit: 10 }) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const skip = (page - 1) * limit;
        const finalFilter = { ...filter, isDeleted: false };
        const departments = await department_model_1.default.find(finalFilter)
            .select("-__v")
            .populate("company", "name code")
            .populate("branch", "name code")
            .populate("headOfDepartment", "name email")
            .limit(limit)
            .skip(skip)
            .sort({ createdAt: -1 })
            .lean();
        const total = await department_model_1.default.countDocuments(finalFilter);
        return {
            departments,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    }
    /* =============================
            GET DEPARTMENT BY ID
       ============================= */
    static async getDepartmentById(_id) {
        const department = await department_model_1.default.findById(_id)
            .select("-__v")
            .populate("company", "name code")
            .populate("branch", "name code")
            .populate("headOfDepartment", "name email")
            .lean();
        if (!department || department.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Department not found!");
        }
        return department;
    }
    /* =============================
            UPDATE DEPARTMENT
       ============================= */
    static async updateDepartment(_id, payload) {
        if (payload.code) {
            const existingDept = await department_model_1.default.findOne({
                company: payload.company,
                code: payload.code.toUpperCase(),
                _id: { $ne: _id },
            });
            if (existingDept) {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Department with this code already exists!");
            }
            payload.code = payload.code.toUpperCase();
        }
        const department = await department_model_1.default.findByIdAndUpdate(_id, payload, {
            new: true,
        })
            .select("-__v")
            .populate("company", "name code")
            .populate("branch", "name code")
            .lean();
        if (!department) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Department not found!");
        }
        return department;
    }
    /* =============================
            DELETE DEPARTMENT
       ============================= */
    static async deleteDepartment(_id) {
        const department = await department_model_1.default.findByIdAndUpdate(_id, { isDeleted: true }, { new: true }).lean();
        if (!department) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Department not found!");
        }
        return department;
    }
    /* =============================
            GET DEPARTMENTS DROPDOWN
       ============================= */
    static async getDepartmentsDropdown(companyId) {
        const departments = await department_model_1.default.find({
            company: companyId,
            isDeleted: false,
            isActive: true,
        })
            .select("name code")
            .lean();
        return departments;
    }
    /* =============================
            COUNT DEPARTMENTS
       ============================= */
    static async countDepartments(filter = {}) {
        return await department_model_1.default.countDocuments({ ...filter, isDeleted: false });
    }
}
exports.DepartmentService = DepartmentService;
