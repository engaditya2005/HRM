"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DesignationService = void 0;
const designation_model_1 = __importDefault(require("./designation.model"));
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
class DesignationService {
    /* =============================
            CREATE DESIGNATION
       ============================= */
    static async createDesignation(payload, createdBy) {
        var _a, _b;
        const existingDesignation = await designation_model_1.default.findOne({
            company: payload.company,
            code: (_a = payload.code) === null || _a === void 0 ? void 0 : _a.toUpperCase(),
        });
        if (existingDesignation) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Designation with this code already exists!");
        }
        const designation = await designation_model_1.default.create({
            ...payload,
            code: (_b = payload.code) === null || _b === void 0 ? void 0 : _b.toUpperCase(),
            createdBy,
        });
        return designation;
    }
    /* =============================
            GET ALL DESIGNATIONS
       ============================= */
    static async getAllDesignations(filter = {}, query = { page: 1, limit: 10 }) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const skip = (page - 1) * limit;
        const finalFilter = { ...filter, isDeleted: false };
        const designations = await designation_model_1.default.find(finalFilter)
            .select("-__v")
            .populate("company", "name code")
            .populate("department", "name code")
            .limit(limit)
            .skip(skip)
            .sort({ level: 1, createdAt: -1 })
            .lean();
        const total = await designation_model_1.default.countDocuments(finalFilter);
        return {
            designations,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    }
    /* =============================
            GET DESIGNATION BY ID
       ============================= */
    static async getDesignationById(_id) {
        const designation = await designation_model_1.default.findById(_id)
            .select("-__v")
            .populate("company", "name code")
            .populate("department", "name code")
            .lean();
        if (!designation || designation.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Designation not found!");
        }
        return designation;
    }
    /* =============================
            UPDATE DESIGNATION
       ============================= */
    static async updateDesignation(_id, payload) {
        if (payload.code) {
            const existingDesignation = await designation_model_1.default.findOne({
                company: payload.company,
                code: payload.code.toUpperCase(),
                _id: { $ne: _id },
            });
            if (existingDesignation) {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Designation with this code already exists!");
            }
            payload.code = payload.code.toUpperCase();
        }
        const designation = await designation_model_1.default.findByIdAndUpdate(_id, payload, {
            new: true,
        })
            .select("-__v")
            .populate("company", "name code")
            .lean();
        if (!designation) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Designation not found!");
        }
        return designation;
    }
    /* =============================
            DELETE DESIGNATION
       ============================= */
    static async deleteDesignation(_id) {
        const designation = await designation_model_1.default.findByIdAndUpdate(_id, { isDeleted: true }, { new: true }).lean();
        if (!designation) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Designation not found!");
        }
        return designation;
    }
    /* =============================
            GET DESIGNATIONS DROPDOWN
       ============================= */
    static async getDesignationsDropdown(companyId, departmentId) {
        const filter = {
            company: companyId,
            isDeleted: false,
            isActive: true,
        };
        if (departmentId) {
            filter.department = departmentId;
        }
        const designations = await designation_model_1.default.find(filter)
            .select("title code level")
            .sort({ level: 1 })
            .lean();
        return designations;
    }
    /* =============================
            COUNT DESIGNATIONS
       ============================= */
    static async countDesignations(filter = {}) {
        return await designation_model_1.default.countDocuments({ ...filter, isDeleted: false });
    }
}
exports.DesignationService = DesignationService;
