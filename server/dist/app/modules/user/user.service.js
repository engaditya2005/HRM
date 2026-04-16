"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserService = void 0;
const user_model_1 = __importDefault(require("./user.model"));
const mongoose_1 = require("mongoose");
const pagination_util_1 = require("core/utils/pagination.util");
class UserService {
    static async findById(userId) {
        return user_model_1.default.findOne({
            _id: new mongoose_1.Types.ObjectId(userId.toString()),
            isActive: true,
            isDeleted: false,
        }).exec();
    }
    static async findByEmail(email) {
        return user_model_1.default.findOne({
            email: email.toLowerCase().trim(),
            isActive: true,
            isDeleted: false,
        }).exec();
    }
    static async findByCompany(companyId, filter = {}) {
        return user_model_1.default.find({
            company: new mongoose_1.Types.ObjectId(companyId.toString()),
            isDeleted: false,
            ...filter,
        }).exec();
    }
    static async createUser(data) {
        const user = new user_model_1.default(data);
        return user.save();
    }
    static async listUsers(filter = {}, query = {}) {
        const { page, limit, skip } = (0, pagination_util_1.toOffsetPagination)(query);
        const mongoFilter = { ...filter, isDeleted: false };
        const [users, total] = await Promise.all([
            user_model_1.default.find(mongoFilter)
                .select("-password -__v")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .exec(),
            user_model_1.default.countDocuments(mongoFilter).exec(),
        ]);
        const totalPages = Math.ceil(total / limit);
        return {
            data: users,
            pagination: {
                total,
                page,
                limit,
                totalPages,
                hasNextPage: page < totalPages,
                hasPrevPage: page > 1,
            },
        };
    }
    static async updateUser(userId, data) {
        return user_model_1.default.findByIdAndUpdate(userId, { $set: data }, { new: true }).exec();
    }
    static async softDeleteUser(userId, deletedBy) {
        return user_model_1.default.findByIdAndUpdate(userId, {
            $set: {
                isDeleted: true,
                isActive: false,
                deletedAt: new Date(),
                deletedBy,
            },
        }, { new: true }).exec();
    }
    static async countUsers(filter = {}) {
        const mongoFilter = { ...filter, isDeleted: false };
        return user_model_1.default.countDocuments(mongoFilter).exec();
    }
}
exports.UserService = UserService;
