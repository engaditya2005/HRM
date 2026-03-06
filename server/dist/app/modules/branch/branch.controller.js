"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BranchController = void 0;
const catchAsync_1 = require("../../utils/catchAsync");
const branch_service_1 = require("./branch.service");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const http_status_1 = __importDefault(require("http-status"));
const AppError_1 = __importDefault(require("../../errors/AppError"));
const axios_1 = require("axios");
class BranchController {
}
exports.BranchController = BranchController;
_a = BranchController;
BranchController.createBranch = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const payload = req.body;
    const loggedInUser = res.locals.user;
    if (loggedInUser.role !== "SUPER_ADMIN") {
        payload.company = loggedInUser.company;
    }
    const branch = await branch_service_1.BranchService.createBranch(payload, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.CREATED,
        success: true,
        message: "Branch created successfully",
        data: branch,
    });
});
BranchController.getAllBranches = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { page, limit, search, company, isActive } = req.query;
    const loggedInUser = res.locals.user;
    const filter = {};
    if (loggedInUser.role !== "SUPER_ADMIN") {
        filter.company = loggedInUser.company;
    }
    else if (company) {
        filter.company = company;
    }
    if (loggedInUser.role === "JUNIOR_ADMIN") {
        filter._id = loggedInUser.branch;
    }
    if (isActive !== undefined) {
        filter.isActive = isActive === "true";
    }
    if (search) {
        filter["$or"] = [
            { name: { $regex: search, $options: "i" } },
            { code: { $regex: search, $options: "i" } },
        ];
    }
    const result = await branch_service_1.BranchService.getAllBranches(filter, {
        page: Number(page) || 1,
        limit: Number(limit) || 10,
    });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Branches fetched successfully",
        data: result,
    });
});
BranchController.getBranchById = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d, _e, _f;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    const branch = await branch_service_1.BranchService.getBranchById(id);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = branch.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot access this branch");
    }
    if (loggedInUser.role === "JUNIOR_ADMIN" &&
        ((_e = branch._id) === null || _e === void 0 ? void 0 : _e.toString()) !== ((_f = loggedInUser.branch) === null || _f === void 0 ? void 0 : _f.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You can only access your own branch");
    }
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Branch fetched successfully",
        data: branch,
    });
});
BranchController.updateBranch = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { id } = req.params;
    const payload = req.body;
    const loggedInUser = res.locals.user;
    const existingBranch = await branch_service_1.BranchService.getBranchById(id);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = existingBranch.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot update this branch");
    }
    const branch = await branch_service_1.BranchService.updateBranch(id, payload);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Branch updated successfully",
        data: branch,
    });
});
BranchController.deleteBranch = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    const existingBranch = await branch_service_1.BranchService.getBranchById(id);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = existingBranch.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot delete this branch");
    }
    await branch_service_1.BranchService.deleteBranch(id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Branch deleted successfully",
        data: null,
    });
});
BranchController.toggleBranchStatus = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { id } = req.params;
    const { isActive } = req.body;
    const loggedInUser = res.locals.user;
    const existingBranch = await branch_service_1.BranchService.getBranchById(id);
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = existingBranch.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot update this branch");
    }
    const branch = await branch_service_1.BranchService.toggleBranchStatus(id, isActive);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: `Branch ${isActive ? "activated" : "deactivated"} successfully`,
        data: branch,
    });
});
BranchController.getBranchesByCompany = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b;
    const loggedInUser = res.locals.user;
    const companyId = req.query.company || loggedInUser.company;
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        (companyId === null || companyId === void 0 ? void 0 : companyId.toString()) !== ((_b = loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot access branches of other companies");
    }
    const branches = await branch_service_1.BranchService.getBranchesByCompany(companyId);
    const filteredBranches = loggedInUser.role === "JUNIOR_ADMIN"
        ? branches.filter((branch) => { var _b, _c; return ((_b = branch._id) === null || _b === void 0 ? void 0 : _b.toString()) === ((_c = loggedInUser.branch) === null || _c === void 0 ? void 0 : _c.toString()); })
        : branches;
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Branches fetched successfully",
        data: filteredBranches,
    });
});
BranchController.countBranches = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const loggedInUser = res.locals.user;
    const filter = {};
    if (loggedInUser.role !== "SUPER_ADMIN") {
        filter.company = loggedInUser.company;
    }
    if (loggedInUser.role === "JUNIOR_ADMIN") {
        filter._id = loggedInUser.branch;
    }
    const total = await branch_service_1.BranchService.countBranches(filter);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Branches count fetched successfully",
        data: { total },
    });
});
