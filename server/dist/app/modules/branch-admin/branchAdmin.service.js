"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BranchAdminService = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
const user_model_1 = __importDefault(require("../user/user.model"));
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const employee_service_1 = require("../employee/employee.service");
const sanitizeUser = (user) => {
    const userObj = user.toObject();
    delete userObj.password;
    return userObj;
};
class BranchAdminService {
    static async createStaff(payload, loggedInUser) {
        if (loggedInUser.role !== "BRANCH_ADMIN" && loggedInUser.role !== "JUNIOR_ADMIN") {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Permission Denied", "Only BRANCH_ADMIN/JUNIOR_ADMIN can create staff");
        }
        if (!loggedInUser.company || !loggedInUser.branch) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Logged in branch admin must belong to a company and branch");
        }
        const normalizedEmail = payload.email.toLowerCase();
        const existingUser = await user_model_1.default.findOne({ email: normalizedEmail, isDeleted: false })
            .select("_id")
            .lean();
        if (existingUser) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "User with this email already exists!");
        }
        if (payload.role !== "EMPLOYEE") {
            const sanitizedPermissions = (payload.permissions || []).filter(Boolean);
            const user = await user_model_1.default.create({
                name: payload.name,
                email: normalizedEmail,
                phone: payload.phone,
                password: payload.password,
                role: payload.role,
                permissions: sanitizedPermissions,
                company: loggedInUser.company,
                branch: loggedInUser.branch,
            });
            return {
                user: sanitizeUser(user),
            };
        }
        if (!payload.employee) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Employee profile is required when role is EMPLOYEE");
        }
        const existingEmployeeEmail = await employee_model_1.default.findOne({
            email: payload.employee.email.toLowerCase(),
            isDeleted: false,
            branch: loggedInUser.branch,
        })
            .select("_id")
            .lean();
        if (existingEmployeeEmail) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Employee with this email already exists in this branch!");
        }
        const session = await mongoose_1.default.startSession();
        try {
            session.startTransaction();
            const createdUsers = await user_model_1.default.create([
                {
                    name: payload.name,
                    email: normalizedEmail,
                    phone: payload.phone,
                    password: payload.password,
                    role: "EMPLOYEE",
                    permissions: [],
                    company: loggedInUser.company,
                    branch: loggedInUser.branch,
                },
            ], { session });
            const createdUser = createdUsers[0];
            const employeeId = await employee_service_1.EmployeeService.generateEmployeeId(loggedInUser.company);
            const createdEmployees = await employee_model_1.default.create([
                {
                    employeeId,
                    firstName: payload.employee.firstName,
                    lastName: payload.employee.lastName,
                    email: payload.employee.email.toLowerCase(),
                    phone: payload.employee.phone,
                    gender: "Other",
                    department: payload.employee.department,
                    designation: payload.employee.designation,
                    joiningDate: new Date(payload.employee.joiningDate),
                    basicSalary: payload.employee.basicSalary,
                    employmentType: payload.employee.employmentType,
                    company: loggedInUser.company,
                    branch: loggedInUser.branch,
                    user: createdUser._id,
                    createdBy: loggedInUser._id,
                },
            ], { session });
            const createdEmployee = createdEmployees[0];
            createdUser.employee = createdEmployee._id;
            await createdUser.save({ session });
            await session.commitTransaction();
            return {
                user: sanitizeUser(createdUser),
                employee: createdEmployee.toObject(),
            };
        }
        catch (error) {
            await session.abortTransaction();
            throw error;
        }
        finally {
            session.endSession();
        }
    }
}
exports.BranchAdminService = BranchAdminService;
