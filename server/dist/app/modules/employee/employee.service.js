"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmployeeService = void 0;
const employee_model_1 = __importDefault(require("./employee.model"));
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
class EmployeeService {
    static async createEmployee(payload, createdBy) {
        var _a, _b;
        const existingEmployee = await employee_model_1.default.findOne({
            company: payload.company,
            employeeId: payload.employeeId,
        });
        if (existingEmployee) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Employee with this ID already exists in this company!");
        }
        const existingEmail = await employee_model_1.default.findOne({
            email: (_a = payload.email) === null || _a === void 0 ? void 0 : _a.toLowerCase(),
            isDeleted: false,
        });
        if (existingEmail) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Employee with this email already exists!");
        }
        const employee = await employee_model_1.default.create({
            ...payload,
            email: (_b = payload.email) === null || _b === void 0 ? void 0 : _b.toLowerCase(),
            createdBy,
        });
        return employee;
    }
    static async getAllEmployees(filter = {}, query = { page: 1, limit: 10 }) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const skip = (page - 1) * limit;
        const finalFilter = { ...filter, isDeleted: false };
        const employees = await employee_model_1.default.find(finalFilter)
            .select("-__v")
            .populate("company", "name code")
            .populate("branch", "name code")
            .populate("department", "name code")
            .populate("designation", "title")
            .populate("reportingManager", "firstName lastName email")
            .limit(limit)
            .skip(skip)
            .sort({ createdAt: -1 })
            .lean();
        const total = await employee_model_1.default.countDocuments(finalFilter);
        return {
            employees,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    }
    static async getEmployeeById(_id) {
        const employee = await employee_model_1.default.findById(_id)
            .select("-__v")
            .populate("company", "name code")
            .populate("branch", "name code")
            .populate("department", "name code")
            .populate("designation", "title")
            .populate("reportingManager", "firstName lastName email")
            .populate("user", "name email role")
            .lean();
        if (!employee || employee.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
        }
        return employee;
    }
    static async getEmployeeByUserId(userId) {
        const employee = await employee_model_1.default.findOne({ user: userId, isDeleted: false })
            .select("-__v")
            .populate("company", "name code")
            .populate("branch", "name code")
            .populate("department", "name code")
            .populate("designation", "title")
            .populate("reportingManager", "firstName lastName email")
            .populate("user", "name email role")
            .lean();
        if (!employee) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
        }
        return employee;
    }
    static async updateEmployee(_id, payload) {
        if (payload.email) {
            const existingEmail = await employee_model_1.default.findOne({
                email: payload.email.toLowerCase(),
                _id: { $ne: _id },
                isDeleted: false,
            });
            if (existingEmail) {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Employee with this email already exists!");
            }
            payload.email = payload.email.toLowerCase();
        }
        const employee = await employee_model_1.default.findByIdAndUpdate(_id, payload, { new: true })
            .select("-__v")
            .populate("company", "name code")
            .populate("branch", "name code")
            .populate("department", "name code")
            .lean();
        if (!employee) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
        }
        return employee;
    }
    static async updateEmployeeByUserId(userId, payload) {
        const existingEmployee = await employee_model_1.default.findOne({ user: userId, isDeleted: false })
            .select("_id")
            .lean();
        if (!(existingEmployee === null || existingEmployee === void 0 ? void 0 : existingEmployee._id)) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
        }
        return this.updateEmployee(existingEmployee._id, payload);
    }
    static async deleteEmployee(_id) {
        const employee = await employee_model_1.default.findByIdAndUpdate(_id, { isDeleted: true, isActive: false }, { new: true }).lean();
        if (!employee) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
        }
        return employee;
    }
    static async toggleEmployeeStatus(_id, isActive) {
        const employee = await employee_model_1.default.findByIdAndUpdate(_id, { isActive }, { new: true })
            .select("-__v")
            .lean();
        if (!employee || employee.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
        }
        return employee;
    }
    static async getEmployeesDropdown(companyId, departmentId, branchId) {
        const filter = {
            company: companyId,
            isDeleted: false,
            isActive: true,
        };
        if (departmentId) {
            filter.department = departmentId;
        }
        if (branchId) {
            filter.branch = branchId;
        }
        const employees = await employee_model_1.default.find(filter)
            .select("employeeId firstName lastName email branch")
            .lean();
        return employees;
    }
    static async countEmployees(filter = {}) {
        return await employee_model_1.default.countDocuments({ ...filter, isDeleted: false });
    }
    static async getEmployeeStats(companyId) {
        const filter = { isDeleted: false };
        if (companyId) {
            filter.company = companyId;
        }
        const [total, active, onNotice, resigned] = await Promise.all([
            employee_model_1.default.countDocuments(filter),
            employee_model_1.default.countDocuments({ ...filter, employmentStatus: "Active" }),
            employee_model_1.default.countDocuments({ ...filter, employmentStatus: "On-Notice" }),
            employee_model_1.default.countDocuments({ ...filter, employmentStatus: "Resigned" }),
        ]);
        return { total, active, onNotice, resigned };
    }
    static async generateEmployeeId(companyId) {
        const count = await employee_model_1.default.countDocuments({ company: companyId });
        const year = new Date().getFullYear().toString().slice(-2);
        return `EMP${year}${String(count + 1).padStart(4, "0")}`;
    }
}
exports.EmployeeService = EmployeeService;
