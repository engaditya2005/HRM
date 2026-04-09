"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CompanyService = void 0;
const company_model_1 = __importDefault(require("./company.model"));
const user_model_1 = __importDefault(require("../user/user.model"));
const axios_1 = require("axios");
const AppError_1 = __importDefault(require("../../errors/AppError"));
const user_service_1 = require("../user/user.service");
const branch_model_1 = __importDefault(require("../branch/branch.model"));
const department_model_1 = __importDefault(require("../department/department.model"));
const designation_model_1 = __importDefault(require("../designation/designation.model"));
const employee_model_1 = __importDefault(require("../employee/employee.model"));
class CompanyService {
    static async generateUniqueCompanyCode(name) {
        const base = (name || "CMP")
            .replace(/[^a-zA-Z0-9]/g, "")
            .toUpperCase()
            .slice(0, 6) || "CMP";
        for (let i = 0; i < 20; i += 1) {
            const random = Math.floor(1000 + Math.random() * 9000);
            const code = `${base}${random}`;
            const exists = await company_model_1.default.exists({ code });
            if (!exists)
                return code;
        }
        throw new AppError_1.default(axios_1.HttpStatusCode.InternalServerError, "Request Failed", "Unable to generate unique company code, please try again");
    }
    /* =============================
            CREATE COMPANY
       ============================= */
    static async createCompany(payload, createdBy) {
        const { adminName, adminRole, adminEmail, adminPassword, code, ...companyData } = payload;
        const finalCode = (code === null || code === void 0 ? void 0 : code.toUpperCase())
            ? code.toUpperCase()
            : await CompanyService.generateUniqueCompanyCode(payload.name || "CMP");
        // Check if company code already exists
        const existingCompany = await company_model_1.default.findOne({
            code: finalCode,
        });
        if (existingCompany) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Company with this code already exists!");
        }
        const existingAdmin = await user_model_1.default.findOne({
            email: adminEmail.toLowerCase(),
            isDeleted: false,
        });
        if (existingAdmin) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "User with this admin email already exists!");
        }
        const company = await company_model_1.default.create({
            ...companyData,
            email: adminEmail.toLowerCase(),
            code: finalCode,
            createdBy,
        });
        try {
            await user_model_1.default.create({
                name: adminName,
                email: adminEmail.toLowerCase(),
                password: adminPassword,
                role: adminRole,
                company: company._id,
            });
        }
        catch (error) {
            await company_model_1.default.findByIdAndDelete(company._id);
            throw error;
        }
        return company;
    }
    /* =============================
            GET ALL COMPANIES
       ============================= */
    static async getAllCompanies(filter = {}, query = { page: 1, limit: 10 }) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const skip = (page - 1) * limit;
        const finalFilter = { ...filter, isDeleted: false };
        const companies = await company_model_1.default.find(finalFilter)
            .select("-__v")
            .populate("createdBy", "name email")
            .limit(limit)
            .skip(skip)
            .sort({ createdAt: -1 })
            .lean();
        const total = await company_model_1.default.countDocuments(finalFilter);
        return {
            companies,
            total,
            page,
            totalPages: Math.ceil(total / limit),
        };
    }
    /* =============================
            GET COMPANY BY ID
       ============================= */
    static async getCompanyById(_id) {
        const company = await company_model_1.default.findById(_id)
            .select("-__v")
            .populate("createdBy", "name email")
            .lean();
        if (!company || company.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Company not found!");
        }
        return company;
    }
    /* =============================
            UPDATE COMPANY
       ============================= */
    static async updateCompany(_id, payload) {
        const { adminName, adminRole, adminEmail, adminPassword, ...companyPayload } = payload;
        // If updating code, check uniqueness
        if (companyPayload.code) {
            const existingCompany = await company_model_1.default.findOne({
                code: companyPayload.code.toUpperCase(),
                _id: { $ne: _id },
            });
            if (existingCompany) {
                throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Company with this code already exists!");
            }
            companyPayload.code = companyPayload.code.toUpperCase();
        }
        if (adminRole && adminRole !== "ADMIN") {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Admin role must be ADMIN");
        }
        const adminUpdates = {};
        if (adminName)
            adminUpdates.name = adminName.trim();
        if (adminPassword)
            adminUpdates.password = adminPassword;
        const needsAdminUpdate = Object.keys(adminUpdates).length > 0 || Boolean(adminEmail);
        if (needsAdminUpdate) {
            const companyAdminUser = await user_model_1.default.findOne({
                company: _id,
                role: "ADMIN",
                isDeleted: false,
            }).lean();
            if (!companyAdminUser) {
                throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Company admin user not found!");
            }
            if (adminEmail) {
                const normalizedEmail = adminEmail.toLowerCase();
                const existingUser = await user_model_1.default.findOne({
                    email: normalizedEmail,
                    _id: { $ne: companyAdminUser._id },
                    isDeleted: false,
                }).lean();
                if (existingUser) {
                    throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "User with this admin email already exists!");
                }
                adminUpdates.email = normalizedEmail;
                companyPayload.email = normalizedEmail;
            }
            await user_service_1.UserService.updateUser({ _id: companyAdminUser._id }, adminUpdates);
        }
        const company = await company_model_1.default.findByIdAndUpdate(_id, companyPayload, { new: true })
            .select("-__v")
            .populate("createdBy", "name email")
            .lean();
        if (!company) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Company not found!");
        }
        return company;
    }
    /* =============================
            DELETE COMPANY (SOFT)
       ============================= */
    static async deleteCompany(_id) {
        const company = await company_model_1.default.findByIdAndUpdate(_id, { isDeleted: true }, { new: true }).lean();
        if (!company) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Company not found!");
        }
        // Cascade delete related entities
        await Promise.all([
            branch_model_1.default.updateMany({ company: _id }, { isDeleted: true }),
            user_model_1.default.updateMany({ company: _id }, { isDeleted: true }),
            department_model_1.default.updateMany({ company: _id }, { isDeleted: true }),
            designation_model_1.default.updateMany({ company: _id }, { isDeleted: true }),
            employee_model_1.default.updateMany({ company: _id }, { isDeleted: true }),
        ]);
        return company;
    }
    /* =============================
            TOGGLE COMPANY STATUS
       ============================= */
    static async toggleCompanyStatus(_id, isActive) {
        const company = await company_model_1.default.findByIdAndUpdate(_id, { isActive }, { new: true })
            .select("-__v")
            .lean();
        if (!company || company.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Company not found!");
        }
        return company;
    }
    /* =============================
            COUNT COMPANIES
       ============================= */
    static async countCompanies(filter = {}) {
        return await company_model_1.default.countDocuments({ ...filter, isDeleted: false });
    }
}
exports.CompanyService = CompanyService;
