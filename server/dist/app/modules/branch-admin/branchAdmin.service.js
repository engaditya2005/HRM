"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BranchAdminService = void 0;
const user_model_1 = __importDefault(require("../user/user.model"));
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const department_model_1 = __importDefault(require("../department/department.model"));
const mongoose_1 = require("mongoose");
const logger_util_1 = require("../../../core/utils/logger.util");
const roles_constant_1 = require("../../../shared/constants/roles.constant");
function mapEmploymentType(value) {
    switch (value) {
        case "Full-Time":
        case "Probation":
            return "full-time";
        case "Part-Time":
            return "part-time";
        case "Contract":
            return "contract";
        case "Intern":
            return "intern";
        default:
            throw new Error(`Invalid employmentType: ${value}`);
    }
}
class BranchAdminService {
    static async createStaff(payload, loggedInUser) {
        var _a, _b;
        const allowed = new Set([
            roles_constant_1.USER_ROLES.ADMIN,
            roles_constant_1.USER_ROLES.BRANCH_ADMIN,
            roles_constant_1.USER_ROLES.JUNIOR_ADMIN,
            roles_constant_1.USER_ROLES.HR,
        ]);
        if (!allowed.has(loggedInUser.role)) {
            throw new Error("Permission denied");
        }
        const normalizedEmail = payload.email.toLowerCase().trim();
        const companyId = payload.company && mongoose_1.Types.ObjectId.isValid(payload.company)
            ? new mongoose_1.Types.ObjectId(payload.company)
            : loggedInUser.company;
        const branchId = payload.branch && mongoose_1.Types.ObjectId.isValid(payload.branch)
            ? new mongoose_1.Types.ObjectId(payload.branch)
            : loggedInUser.branch;
        if (!companyId) {
            throw new Error("Company is required");
        }
        if (loggedInUser.role !== "ADMIN" && !branchId) {
            throw new Error("Branch is required for this role");
        }
        const existingUser = await user_model_1.default.findOne({ email: normalizedEmail })
            .select("_id isDeleted employee")
            .lean()
            .exec();
        if (existingUser && !existingUser.isDeleted) {
            throw new Error("User with this email already exists");
        }
        if (existingUser && existingUser.isDeleted) {
            await user_model_1.default.findByIdAndDelete(existingUser._id).exec();
            if (existingUser.employee) {
                await employee_model_1.default.findByIdAndDelete(existingUser.employee).exec();
            }
        }
        if (payload.role !== "EMPLOYEE") {
            const user = await user_model_1.default.create({
                name: payload.name,
                email: normalizedEmail,
                phone: payload.phone,
                password: payload.password,
                role: payload.role,
                permissions: (payload.permissions || []).filter(Boolean),
                company: companyId,
                branch: branchId,
                accessibleDepartments: (payload.accessibleDepartments || [])
                    .filter((id) => mongoose_1.Types.ObjectId.isValid(id))
                    .map((id) => new mongoose_1.Types.ObjectId(id)),
                allDepartmentsAccess: (_a = payload.allDepartmentsAccess) !== null && _a !== void 0 ? _a : true,
            });
            return { user: user.toJSON() };
        }
        if (!payload.employee) {
            throw new Error("Employee profile is required when role is EMPLOYEE");
        }
        const createdUser = await user_model_1.default.create({
            name: payload.name,
            email: normalizedEmail,
            phone: payload.phone,
            password: payload.password,
            role: roles_constant_1.USER_ROLES.EMPLOYEE,
            permissions: [],
            company: companyId,
            ...(branchId ? { branch: branchId } : {}),
        });
        try {
            const joinDate = new Date(payload.employee.joiningDate);
            const employee = await this.createEmployee({
                firstName: payload.employee.firstName,
                lastName: payload.employee.lastName,
                email: payload.employee.email.toLowerCase().trim(),
                phone: payload.employee.phone,
                department: new mongoose_1.Types.ObjectId(payload.employee.department),
                designation: new mongoose_1.Types.ObjectId(payload.employee.designation),
                dateOfJoining: joinDate,
                joiningDate: joinDate,
                geofenceEnabled: (_b = payload.employee.geofenceEnabled) !== null && _b !== void 0 ? _b : false,
                employmentType: mapEmploymentType(payload.employee.employmentType),
                salary: {
                    basic: payload.employee.basicSalary,
                    hra: 0,
                    conveyance: 0,
                    medical: 0,
                    special: 0,
                    gross: payload.employee.basicSalary,
                },
                basicSalary: payload.employee.basicSalary,
                user: createdUser._id,
            }, companyId, branchId);
            await user_model_1.default.findByIdAndUpdate(createdUser._id, {
                $set: { employee: employee._id },
            }).exec();
            return { user: createdUser.toJSON(), employee: employee.toJSON() };
        }
        catch (err) {
            await user_model_1.default.findByIdAndDelete(createdUser._id).exec();
            throw err;
        }
    }
    static async getBranchStats(branchId, companyId) {
        const [employeeCount, departmentCount, userCount] = await Promise.all([
            employee_model_1.default.countDocuments({
                branch: new mongoose_1.Types.ObjectId(branchId.toString()),
                company: new mongoose_1.Types.ObjectId(companyId.toString()),
                isActive: true,
                isDeleted: false,
            }),
            department_model_1.default.countDocuments({
                branch: new mongoose_1.Types.ObjectId(branchId.toString()),
                company: new mongoose_1.Types.ObjectId(companyId.toString()),
                isDeleted: false,
            }),
            user_model_1.default.countDocuments({
                branch: new mongoose_1.Types.ObjectId(branchId.toString()),
                company: new mongoose_1.Types.ObjectId(companyId.toString()),
                isActive: true,
                isDeleted: false,
            }),
        ]);
        return { employeeCount, departmentCount, userCount };
    }
    static async listBranchEmployees(branchId, companyId, filters = {}) {
        const { department, isActive = true, search, page = 1, limit = 20, } = filters;
        const query = {
            branch: new mongoose_1.Types.ObjectId(branchId.toString()),
            company: new mongoose_1.Types.ObjectId(companyId.toString()),
            isDeleted: false,
        };
        if (isActive !== undefined)
            query.isActive = isActive;
        if (department)
            query.department = new mongoose_1.Types.ObjectId(department);
        if (search) {
            query.$or = [
                { firstName: new RegExp(search, "i") },
                { lastName: new RegExp(search, "i") },
                { employeeId: new RegExp(search, "i") },
                { email: new RegExp(search, "i") },
            ];
        }
        const skip = (page - 1) * limit;
        const [employees, total] = await Promise.all([
            employee_model_1.default.find(query)
                .populate("department", "name")
                .populate("designation", "name")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean()
                .exec(),
            employee_model_1.default.countDocuments(query),
        ]);
        return {
            employees,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
    static async createEmployee(data, companyId, branchId) {
        const year = new Date().getFullYear().toString().slice(-2);
        const prefix = `EMP${year}`;
        // Get highest existing ID (including deleted) to avoid duplicates
        const allIds = await employee_model_1.default.find({
            company: new mongoose_1.Types.ObjectId(companyId.toString()),
            employeeId: new RegExp(`^${prefix}`),
        })
            .select("employeeId")
            .lean()
            .exec();
        let nextNum = 1;
        if (allIds.length > 0) {
            const nums = allIds
                .map((e) => parseInt((e.employeeId || "").replace(prefix, ""), 10))
                .filter((n) => !isNaN(n));
            if (nums.length > 0)
                nextNum = Math.max(...nums) + 1;
        }
        const salary = data.salary;
        if (salary && !salary.gross) {
            salary.gross =
                (salary.basic || 0) +
                    (salary.hra || 0) +
                    (salary.conveyance || 0) +
                    (salary.medical || 0) +
                    (salary.special || 0);
        }
        // Retry loop — in case of duplicate key, try next number
        for (let attempt = 0; attempt < 10; attempt++) {
            const employeeId = `${prefix}${(nextNum + attempt).toString().padStart(4, "0")}`;
            try {
                const employee = new employee_model_1.default({
                    ...data,
                    employeeId,
                    company: new mongoose_1.Types.ObjectId(companyId.toString()),
                    ...(branchId
                        ? { branch: new mongoose_1.Types.ObjectId(branchId.toString()) }
                        : {}),
                    basicSalary: (salary === null || salary === void 0 ? void 0 : salary.basic) || data.basicSalary || 0,
                    joiningDate: data.dateOfJoining || data.joiningDate || new Date(),
                });
                const saved = await employee.save();
                logger_util_1.logger.info({
                    employeeId: saved._id.toString(),
                    employeeCode: employeeId,
                    ...(branchId ? { branch: branchId.toString() } : {}),
                }, "Employee created by branch admin");
                return saved;
            }
            catch (err) {
                if ((err === null || err === void 0 ? void 0 : err.code) === 11000 && attempt < 9) {
                    // Duplicate key — try next number
                    continue;
                }
                throw err;
            }
        }
        throw new Error("Could not generate a unique employee ID after 10 attempts");
    }
    static async listBranchUsers(branchId, companyId) {
        const users = await user_model_1.default.find({
            branch: new mongoose_1.Types.ObjectId(branchId.toString()),
            company: new mongoose_1.Types.ObjectId(companyId.toString()),
            isActive: true,
            isDeleted: false,
        })
            .select("-password")
            .populate("employee", "firstName lastName employeeId")
            .lean()
            .exec();
        return users;
    }
}
exports.BranchAdminService = BranchAdminService;
