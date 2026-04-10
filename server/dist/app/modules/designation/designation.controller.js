"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.DesignationController = void 0;
const catchAsync_1 = require("../../utils/catchAsync");
const designation_service_1 = require("./designation.service");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const http_status_1 = __importDefault(require("http-status"));
const AppError_1 = __importDefault(require("../../errors/AppError"));
const axios_1 = require("axios");
class DesignationController {
    static getUserBranchId(loggedInUser) {
        var _b, _c, _d;
        if (!(loggedInUser === null || loggedInUser === void 0 ? void 0 : loggedInUser.branch))
            return undefined;
        if (typeof loggedInUser.branch === "string")
            return loggedInUser.branch;
        if ((_b = loggedInUser.branch) === null || _b === void 0 ? void 0 : _b._id)
            return loggedInUser.branch._id.toString();
        return (_d = (_c = loggedInUser.branch).toString) === null || _d === void 0 ? void 0 : _d.call(_c);
    }
    static getRequiredBranchId(loggedInUser) {
        const branchId = _a.getUserBranchId(loggedInUser);
        if (!branchId) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Branch is not assigned to this user");
        }
        return branchId;
    }
    static getEntityBranchId(entity) {
        var _b, _c, _d;
        if (!(entity === null || entity === void 0 ? void 0 : entity.branch))
            return undefined;
        if (typeof entity.branch === "string")
            return entity.branch;
        if ((_b = entity.branch) === null || _b === void 0 ? void 0 : _b._id)
            return entity.branch._id.toString();
        return (_d = (_c = entity.branch).toString) === null || _d === void 0 ? void 0 : _d.call(_c);
    }
    static ensureDesignationScopeAccess(loggedInUser, designation) {
        var _b, _c, _d;
        if (loggedInUser.role === "SUPER_ADMIN")
            return;
        if (((_c = (_b = designation.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
        }
        if (loggedInUser.role !== "ADMIN") {
            const userBranchId = _a.getRequiredBranchId(loggedInUser);
            const designationBranchId = _a.getEntityBranchId(designation);
            if (designationBranchId !== userBranchId) {
                throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
            }
        }
    }
}
exports.DesignationController = DesignationController;
_a = DesignationController;
/* =============================
        CREATE DESIGNATION
   ============================= */
DesignationController.createDesignation = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;
    if (loggedInUser.role !== "SUPER_ADMIN") {
        payload.company = loggedInUser.company;
        if (loggedInUser.role === "ADMIN") {
            payload.branch = null;
        }
        else {
            payload.branch = _a.getRequiredBranchId(loggedInUser);
        }
    }
    const designation = await designation_service_1.DesignationService.createDesignation(payload, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.CREATED,
        success: true,
        message: "Designation created successfully",
        data: designation,
    });
});
/* =============================
        GET ALL DESIGNATIONS
   ============================= */
DesignationController.getAllDesignations = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { page, limit, search, company, department } = req.query;
    const loggedInUser = res.locals.user;
    const filter = {};
    if (loggedInUser.role !== "SUPER_ADMIN") {
        filter.company = loggedInUser.company;
        if (loggedInUser.role === "ADMIN") {
            filter.branch = null;
        }
        else {
            filter.branch = _a.getRequiredBranchId(loggedInUser);
        }
    }
    else if (company) {
        filter.company = company;
    }
    if (department)
        filter.department = department;
    if (search) {
        filter["$or"] = [
            { title: { $regex: search, $options: "i" } },
            { code: { $regex: search, $options: "i" } },
        ];
    }
    const result = await designation_service_1.DesignationService.getAllDesignations(filter, {
        page: Number(page) || 1,
        limit: Number(limit) || 10,
    });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Designations fetched successfully",
        data: result,
    });
});
/* =============================
        GET DESIGNATION BY ID
   ============================= */
DesignationController.getDesignationById = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const id = req.params.id;
    const loggedInUser = res.locals.user;
    const designation = await designation_service_1.DesignationService.getDesignationById(id);
    _a.ensureDesignationScopeAccess(loggedInUser, designation);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Designation fetched successfully",
        data: designation,
    });
});
/* =============================
        UPDATE DESIGNATION
   ============================= */
DesignationController.updateDesignation = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const id = req.params.id;
    const payload = req.body;
    const loggedInUser = res.locals.user;
    const existingDesignation = await designation_service_1.DesignationService.getDesignationById(id);
    _a.ensureDesignationScopeAccess(loggedInUser, existingDesignation);
    const designation = await designation_service_1.DesignationService.updateDesignation(id, payload);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Designation updated successfully",
        data: designation,
    });
});
/* =============================
        DELETE DESIGNATION
   ============================= */
DesignationController.deleteDesignation = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const id = req.params.id;
    const loggedInUser = res.locals.user;
    const existingDesignation = await designation_service_1.DesignationService.getDesignationById(id);
    _a.ensureDesignationScopeAccess(loggedInUser, existingDesignation);
    await designation_service_1.DesignationService.deleteDesignation(id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Designation deleted successfully",
        data: null,
    });
});
/* =============================
        GET DESIGNATIONS DROPDOWN
   ============================= */
DesignationController.getDesignationsDropdown = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b;
    const loggedInUser = res.locals.user;
    const companyId = req.query.company || loggedInUser.company;
    const departmentId = req.query.department;
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        (companyId === null || companyId === void 0 ? void 0 : companyId.toString()) !== ((_b = loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    const filter = { company: companyId };
    if (departmentId)
        filter.department = departmentId;
    if (loggedInUser.role === "ADMIN") {
        filter.branch = null;
    }
    else if (loggedInUser.role !== "SUPER_ADMIN") {
        filter.branch = _a.getRequiredBranchId(loggedInUser);
    }
    else if (req.query.branch) {
        filter.branch = req.query.branch;
    }
    const designations = await designation_service_1.DesignationService.getDesignationsDropdown(filter);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Designations fetched successfully",
        data: designations,
    });
});
/* =============================
        COUNT DESIGNATIONS
   ============================= */
DesignationController.countDesignations = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const loggedInUser = res.locals.user;
    const filter = {};
    if (loggedInUser.role !== "SUPER_ADMIN") {
        filter.company = loggedInUser.company;
        if (loggedInUser.role === "ADMIN") {
            filter.branch = null;
        }
        else {
            filter.branch = _a.getRequiredBranchId(loggedInUser);
        }
    }
    const total = await designation_service_1.DesignationService.countDesignations(filter);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Designations count fetched successfully",
        data: { total },
    });
});
