"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.DepartmentController = void 0;
const catchAsync_1 = require("../../utils/catchAsync");
const department_service_1 = require("./department.service");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const http_status_1 = __importDefault(require("http-status"));
const AppError_1 = __importDefault(require("../../errors/AppError"));
const axios_1 = require("axios");
class DepartmentController {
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
    static ensureDepartmentScopeAccess(loggedInUser, department) {
        var _b, _c, _d;
        if (loggedInUser.role === "SUPER_ADMIN")
            return;
        if (((_c = (_b = department.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot access this department");
        }
        if (loggedInUser.role !== "ADMIN") {
            const userBranchId = _a.getRequiredBranchId(loggedInUser);
            const departmentBranchId = _a.getEntityBranchId(department);
            if (departmentBranchId !== userBranchId) {
                throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You cannot access this department");
            }
        }
    }
}
exports.DepartmentController = DepartmentController;
_a = DepartmentController;
/* =============================
        CREATE DEPARTMENT
   ============================= */
DepartmentController.createDepartment = (0, catchAsync_1.catchAsync)(async (req, res) => {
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
    const department = await department_service_1.DepartmentService.createDepartment(payload, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.CREATED,
        success: true,
        message: "Department created successfully",
        data: department,
    });
});
/* =============================
        GET ALL DEPARTMENTS
   ============================= */
DepartmentController.getAllDepartments = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { page, limit, search, company } = req.query;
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
    if (search) {
        filter["$or"] = [
            { name: { $regex: search, $options: "i" } },
            { code: { $regex: search, $options: "i" } },
        ];
    }
    console.log("GET ALL DEPTS - User Role:", loggedInUser.role, "Branch:", loggedInUser.branch);
    console.log("GET ALL DEPTS - Final Filter:", filter);
    const result = await department_service_1.DepartmentService.getAllDepartments(filter, {
        page: Number(page) || 1,
        limit: Number(limit) || 10,
    });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Departments fetched successfully",
        data: result,
    });
});
/* =============================
        GET DEPARTMENT BY ID
   ============================= */
DepartmentController.getDepartmentById = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const id = req.params.id;
    const loggedInUser = res.locals.user;
    const department = await department_service_1.DepartmentService.getDepartmentById(id);
    _a.ensureDepartmentScopeAccess(loggedInUser, department);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Department fetched successfully",
        data: department,
    });
});
/* =============================
        UPDATE DEPARTMENT
   ============================= */
DepartmentController.updateDepartment = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const id = req.params.id;
    const payload = req.body;
    const loggedInUser = res.locals.user;
    const existingDept = await department_service_1.DepartmentService.getDepartmentById(id);
    _a.ensureDepartmentScopeAccess(loggedInUser, existingDept);
    const department = await department_service_1.DepartmentService.updateDepartment(id, payload);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Department updated successfully",
        data: department,
    });
});
/* =============================
        DELETE DEPARTMENT
   ============================= */
DepartmentController.deleteDepartment = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const id = req.params.id;
    const loggedInUser = res.locals.user;
    const existingDept = await department_service_1.DepartmentService.getDepartmentById(id);
    _a.ensureDepartmentScopeAccess(loggedInUser, existingDept);
    await department_service_1.DepartmentService.deleteDepartment(id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Department deleted successfully",
        data: null,
    });
});
/* =============================
        GET DEPARTMENTS DROPDOWN
   ============================= */
DepartmentController.getDepartmentsDropdown = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b;
    const loggedInUser = res.locals.user;
    const companyId = req.query.company || loggedInUser.company;
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        (companyId === null || companyId === void 0 ? void 0 : companyId.toString()) !== ((_b = loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    const filter = { company: companyId };
    if (loggedInUser.role === "ADMIN") {
        filter.branch = null;
    }
    else if (loggedInUser.role !== "SUPER_ADMIN") {
        filter.branch = _a.getRequiredBranchId(loggedInUser);
    }
    else if (req.query.branch) {
        filter.branch = req.query.branch;
    }
    const departments = await department_service_1.DepartmentService.getDepartmentsDropdown(filter);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Departments fetched successfully",
        data: departments,
    });
});
/* =============================
        COUNT DEPARTMENTS
   ============================= */
DepartmentController.countDepartments = (0, catchAsync_1.catchAsync)(async (req, res) => {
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
    const total = await department_service_1.DepartmentService.countDepartments(filter);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Departments count fetched successfully",
        data: { total },
    });
});
