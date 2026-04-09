"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserService = void 0;
const user_model_1 = __importDefault(require("./user.model"));
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const roster_model_1 = __importDefault(require("../roster/roster.model"));
class UserService {
    /* =============================
            CREATE NEW USER
       ============================= */
    static async createNewUser(payload) {
        if (!payload.email) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Email is required!");
        }
        const email = payload.email.toLowerCase();
        const existingUser = await user_model_1.default.findOne({ email });
        if (existingUser) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "User with this email already exists!");
        }
        // Role validation
        if (!payload.role) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Role is required!");
        }
        // Company required except SUPER_ADMIN
        if (payload.role !== "SUPER_ADMIN" && !payload.company) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Company is required!");
        }
        // Junior Admin must have permissions
        if (payload.role === "JUNIOR_ADMIN" &&
            (!payload.permissions || payload.permissions.length === 0)) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Permissions required for Junior Admin!");
        }
        const newUser = await user_model_1.default.create({
            ...payload,
            email,
        });
        const userObj = newUser.toObject();
        delete userObj.password;
        return userObj;
    }
    /* =============================
            GET USER BY ID
       ============================= */
    static async findUserById(_id) {
        const user = await user_model_1.default.findById(_id)
            .select("-password -__v -updatedAt")
            .populate("company", "name code")
            .populate("branch", "name code")
            .populate("employee", "employeeId firstName lastName email")
            .lean();
        if (!user || user.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "User not found!");
        }
        return user;
    }
    /* =============================
            GET USER BY EMAIL (FOR LOGIN)
       ============================= */
    static async findUserByEmail(email, withPassword = false) {
        const query = user_model_1.default.findOne({ email: email.toLowerCase() });
        if (withPassword) {
            query.select("+password");
        }
        else {
            query.select("-password -__v -updatedAt");
        }
        const user = await query
            .populate("company", "name code")
            .populate("branch", "name code")
            .populate("employee", "employeeId firstName lastName email");
        if (!user || user.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "User not found!");
        }
        return user;
    }
    /* =============================
            GET USER LIST
       ============================= */
    static async findUserList(filter = {}, query = { page: 1, limit: 10 }) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const skip = (page - 1) * limit;
        const finalFilter = { ...filter, isDeleted: false };
        const users = await user_model_1.default.find(finalFilter)
            .select("-password -__v -updatedAt")
            .populate("company", "name code")
            .populate("branch", "name code")
            .populate("employee", "employeeId firstName lastName email")
            .limit(limit)
            .skip(skip)
            .sort({ createdAt: -1 })
            .lean();
        const total = await user_model_1.default.countDocuments(finalFilter);
        return {
            users,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    }
    /* =============================
            UPDATE USER
       ============================= */
    static async updateUser(query, updateDocument) {
        // Prevent updating to SUPER_ADMIN
        if (updateDocument.role === "SUPER_ADMIN") {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Permission Denied", "Cannot assign SUPER_ADMIN role");
        }
        // Junior admin permissions validation
        if (updateDocument.role === "JUNIOR_ADMIN" &&
            updateDocument.permissions &&
            updateDocument.permissions.length === 0) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Permissions required for Junior Admin!");
        }
        // Password hashing if updated
        if (updateDocument.password) {
            const salt = await bcryptjs_1.default.genSalt(10);
            updateDocument.password = await bcryptjs_1.default.hash(updateDocument.password, salt);
        }
        const updatedUser = await user_model_1.default.findOneAndUpdate(query, updateDocument, { new: true })
            .select("-password")
            .populate("company", "name code")
            .populate("branch", "name code")
            .populate("employee", "employeeId firstName lastName email")
            .lean();
        if (!updatedUser) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "User not found!");
        }
        return updatedUser;
    }
    /* =============================
            HARD DELETE USER
       ============================= */
    static async deleteUserById(_id) {
        const user = await user_model_1.default.findByIdAndDelete(_id).lean();
        if (!user) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "User not found!");
        }
        // Hard delete associated employee if exists
        if (user.employee) {
            await employee_model_1.default.findByIdAndDelete(user.employee);
            // Hard delete associated rosters
            await roster_model_1.default.deleteMany({ employee: user.employee });
        }
        else {
            // In case we only have user id in Employee model for some reason
            const employee = await employee_model_1.default.findOneAndDelete({ user: _id });
            if (employee) {
                await roster_model_1.default.deleteMany({ employee: employee._id });
            }
        }
        return user;
    }
    /* =============================
            RESTORE USER
       ============================= */
    static async restoreUserById(_id) {
        const user = await user_model_1.default.findByIdAndUpdate(_id, { isDeleted: false }, { new: true })
            .select("-password")
            .populate("company", "name code")
            .populate("branch", "name code")
            .populate("employee", "employeeId firstName lastName email")
            .lean();
        if (!user) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "User not found!");
        }
        return user;
    }
    /* =============================
            CHANGE USER STATUS
       ============================= */
    static async changeUserStatus(_id, isActive) {
        const user = await user_model_1.default.findByIdAndUpdate(_id, { isActive }, { new: true })
            .select("-password")
            .populate("company", "name code")
            .populate("branch", "name code")
            .populate("employee", "employeeId firstName lastName email")
            .lean();
        if (!user || user.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "User not found!");
        }
        return user;
    }
    /* =============================
            COUNT USERS
       ============================= */
    static async countUsers(filter = {}) {
        return await user_model_1.default.countDocuments({ ...filter, isDeleted: false });
    }
}
exports.UserService = UserService;
