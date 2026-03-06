"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShiftService = void 0;
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
const shift_model_1 = __importDefault(require("./shift.model"));
class ShiftService {
    static async createShift(payload, createdBy) {
        var _a, _b;
        const existingName = await shift_model_1.default.findOne({
            company: payload.company,
            name: payload.name,
            isDeleted: false,
        });
        if (existingName) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Shift with this name already exists!");
        }
        const existingCode = await shift_model_1.default.findOne({
            company: payload.company,
            code: (_a = payload.code) === null || _a === void 0 ? void 0 : _a.toUpperCase(),
            isDeleted: false,
        });
        if (existingCode) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Shift with this code already exists!");
        }
        if (payload.isDefault) {
            await shift_model_1.default.updateMany({ company: payload.company, isDeleted: false }, { $set: { isDefault: false } });
        }
        const shift = await shift_model_1.default.create({
            ...payload,
            code: (_b = payload.code) === null || _b === void 0 ? void 0 : _b.toUpperCase(),
            createdBy,
        });
        return shift;
    }
    static async getAllShifts(filter = {}, query = { page: 1, limit: 10 }) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const skip = (page - 1) * limit;
        const finalFilter = { ...filter, isDeleted: false };
        const shifts = await shift_model_1.default.find(finalFilter)
            .select("-__v")
            .populate("company", "name code")
            .populate("branch", "name code")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();
        const total = await shift_model_1.default.countDocuments(finalFilter);
        return {
            shifts,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    }
    static async getShiftById(_id) {
        const shift = await shift_model_1.default.findById(_id)
            .select("-__v")
            .populate("company", "name code")
            .populate("branch", "name code")
            .lean();
        if (!shift || shift.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Shift not found!");
        }
        return shift;
    }
    static async updateShift(_id, payload) {
        const existingShift = await shift_model_1.default.findById(_id).lean();
        if (!existingShift || existingShift.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Shift not found!");
        }
        if (payload.name) {
            const duplicateName = await shift_model_1.default.findOne({
                company: existingShift.company,
                name: payload.name,
                _id: { $ne: _id },
                isDeleted: false,
            });
            if (duplicateName) {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Shift with this name already exists!");
            }
        }
        if (payload.code) {
            const duplicateCode = await shift_model_1.default.findOne({
                company: existingShift.company,
                code: payload.code.toUpperCase(),
                _id: { $ne: _id },
                isDeleted: false,
            });
            if (duplicateCode) {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Shift with this code already exists!");
            }
            payload.code = payload.code.toUpperCase();
        }
        if (payload.isDefault) {
            await shift_model_1.default.updateMany({ company: existingShift.company, _id: { $ne: _id }, isDeleted: false }, { $set: { isDefault: false } });
        }
        const shift = await shift_model_1.default.findByIdAndUpdate(_id, payload, { new: true })
            .select("-__v")
            .populate("company", "name code")
            .populate("branch", "name code")
            .lean();
        if (!shift || shift.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Shift not found!");
        }
        return shift;
    }
    static async deleteShift(_id) {
        const shift = await shift_model_1.default.findByIdAndUpdate(_id, { isDeleted: true, isActive: false, isDefault: false }, { new: true }).lean();
        if (!shift) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Shift not found!");
        }
        return shift;
    }
    static async toggleShiftStatus(_id, isActive) {
        const shift = await shift_model_1.default.findByIdAndUpdate(_id, { isActive }, { new: true })
            .select("-__v")
            .lean();
        if (!shift || shift.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Shift not found!");
        }
        return shift;
    }
    static async getShiftDropdown(companyId, branchId) {
        const filter = {
            company: companyId,
            isDeleted: false,
            isActive: true,
        };
        if (branchId) {
            filter.branch = branchId;
        }
        return shift_model_1.default.find(filter)
            .select("name code startTime endTime isNightShift")
            .sort({ name: 1 })
            .lean();
    }
}
exports.ShiftService = ShiftService;
