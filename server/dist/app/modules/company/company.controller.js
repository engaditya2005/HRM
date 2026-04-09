"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CompanyController = void 0;
const catchAsync_1 = require("../../utils/catchAsync");
const company_service_1 = require("./company.service");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const http_status_1 = __importDefault(require("http-status"));
const AppError_1 = __importDefault(require("../../errors/AppError"));
const axios_1 = require("axios");
class CompanyController {
}
exports.CompanyController = CompanyController;
_a = CompanyController;
/* =============================
        CREATE COMPANY
   ============================= */
CompanyController.createCompany = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;
    const company = await company_service_1.CompanyService.createCompany(payload, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.CREATED,
        success: true,
        message: "Company created successfully",
        data: company,
    });
});
/* =============================
        GET ALL COMPANIES
   ============================= */
CompanyController.getAllCompanies = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { page, limit, search, isActive } = req.query;
    const filter = {};
    if (isActive !== undefined) {
        filter.isActive = isActive === "true";
    }
    if (search) {
        filter["$or"] = [
            { name: { $regex: search, $options: "i" } },
            { code: { $regex: search, $options: "i" } },
            { email: { $regex: search, $options: "i" } },
        ];
    }
    const result = await company_service_1.CompanyService.getAllCompanies(filter, {
        page: Number(page) || 1,
        limit: Number(limit) || 10,
    });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Companies fetched successfully",
        data: result,
    });
});
/* =============================
        GET COMPANY BY ID
   ============================= */
CompanyController.getCompanyById = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    if ((loggedInUser === null || loggedInUser === void 0 ? void 0 : loggedInUser.role) !== "SUPER_ADMIN" &&
        (id === null || id === void 0 ? void 0 : id.toString()) !== ((_b = loggedInUser === null || loggedInUser === void 0 ? void 0 : loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot access this company");
    }
    const company = await company_service_1.CompanyService.getCompanyById(id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Company fetched successfully",
        data: company,
    });
});
/* =============================
        GET MY COMPANY
   ============================= */
CompanyController.getMyCompany = (0, catchAsync_1.catchAsync)(async (_req, res) => {
    const loggedInUser = res.locals.user;
    if (!(loggedInUser === null || loggedInUser === void 0 ? void 0 : loggedInUser.company)) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Company is required for this user");
    }
    const company = await company_service_1.CompanyService.getCompanyById(loggedInUser.company);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Company fetched successfully",
        data: company,
    });
});
/* =============================
        UPDATE COMPANY
   ============================= */
CompanyController.updateCompany = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b;
    const { id } = req.params;
    const payload = req.body;
    const loggedInUser = res.locals.user;
    if ((loggedInUser === null || loggedInUser === void 0 ? void 0 : loggedInUser.role) !== "SUPER_ADMIN" &&
        (id === null || id === void 0 ? void 0 : id.toString()) !== ((_b = loggedInUser === null || loggedInUser === void 0 ? void 0 : loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot update this company");
    }
    const company = await company_service_1.CompanyService.updateCompany(id, payload);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Company updated successfully",
        data: company,
    });
});
/* =============================
        UPDATE MY COMPANY
   ============================= */
CompanyController.updateMyCompany = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const loggedInUser = res.locals.user;
    if (!(loggedInUser === null || loggedInUser === void 0 ? void 0 : loggedInUser.company)) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Company is required for this user");
    }
    const payload = req.body;
    const company = await company_service_1.CompanyService.updateCompany(loggedInUser.company, payload);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Company updated successfully",
        data: company,
    });
});
/* =============================
        DELETE COMPANY
   ============================= */
CompanyController.deleteCompany = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { id } = req.params;
    await company_service_1.CompanyService.deleteCompany(id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Company deleted successfully",
        data: null,
    });
});
/* =============================
        TOGGLE STATUS
   ============================= */
CompanyController.toggleCompanyStatus = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { id } = req.params;
    const { isActive } = req.body;
    const company = await company_service_1.CompanyService.toggleCompanyStatus(id, isActive);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: `Company ${isActive ? "activated" : "deactivated"} successfully`,
        data: company,
    });
});
/* =============================
        COUNT COMPANIES
   ============================= */
CompanyController.countCompanies = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const total = await company_service_1.CompanyService.countCompanies();
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Companies count fetched successfully",
        data: { total },
    });
});
