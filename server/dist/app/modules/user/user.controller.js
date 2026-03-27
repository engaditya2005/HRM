"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.UserController = void 0;
const catchAsync_1 = require("../../utils/catchAsync");
const user_service_1 = require("./user.service");
const AppError_1 = __importDefault(require("../../errors/AppError"));
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const axios_1 = require("axios");
const http_status_1 = __importDefault(require("http-status"));
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const branch_model_1 = __importDefault(require("../branch/branch.model"));
class UserController {
}
exports.UserController = UserController;
_a = UserController;
UserController.createUser = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d, _e, _f, _g;
    const payload = req.body;
    const loggedInUser = res.locals.user;
    if (!loggedInUser) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Unauthorized, 'Unauthorized', 'Please login first');
    }
    if (payload.role === 'SUPER_ADMIN') {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Permission Denied', 'Cannot create SUPER_ADMIN');
    }
    if (loggedInUser.role === 'SUPER_ADMIN') {
        if (payload.role !== 'ADMIN') {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Permission Denied', 'SUPER_ADMIN can only create ADMIN users');
        }
        if (!payload.company) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, 'Request Failed', 'Company is required to create ADMIN user');
        }
    }
    else if (loggedInUser.role === 'ADMIN') {
        payload.company = loggedInUser.company;
        if (payload.role !== 'JUNIOR_ADMIN' && payload.role !== 'HR') {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Permission Denied', 'ADMIN can only create JUNIOR_ADMIN or HR users');
        }
        if (!payload.permissions || payload.permissions.length === 0) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, 'Request Failed', 'Permissions required for JUNIOR_ADMIN/HR');
        }
        if (payload.branch) {
            const branch = await branch_model_1.default.findById(payload.branch).lean();
            if (!branch || branch.isDeleted) {
                throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, 'Request Failed', 'Branch not found');
            }
            if (((_b = branch.company) === null || _b === void 0 ? void 0 : _b.toString()) !== ((_c = loggedInUser.company) === null || _c === void 0 ? void 0 : _c.toString())) {
                throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Permission Denied', 'You can only assign branches from your company');
            }
        }
    }
    else if (loggedInUser.role === 'JUNIOR_ADMIN') {
        payload.company = loggedInUser.company;
        payload.branch = loggedInUser.branch;
        payload.role = 'EMPLOYEE';
        payload.permissions = [];
        if (!payload.employee) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, 'Request Failed', 'Employee is required to create credentials');
        }
        const employee = await employee_model_1.default.findById(payload.employee).lean();
        if (!employee || employee.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, 'Request Failed', 'Employee not found');
        }
        if (((_d = employee.company) === null || _d === void 0 ? void 0 : _d.toString()) !== ((_e = loggedInUser.company) === null || _e === void 0 ? void 0 : _e.toString())) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Permission Denied', 'You can only create users for your company employees');
        }
        if (((_f = employee.branch) === null || _f === void 0 ? void 0 : _f.toString()) !== ((_g = loggedInUser.branch) === null || _g === void 0 ? void 0 : _g.toString())) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Permission Denied', 'You can only create users for your branch employees');
        }
        if (employee.user) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, 'Request Failed', 'Credentials already created for this employee');
        }
        payload.name = payload.name || `${employee.firstName} ${employee.lastName}`;
        payload.email = payload.email || employee.email;
    }
    else {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Permission Denied', 'You are not allowed to create users');
    }
    const newUser = await user_service_1.UserService.createNewUser(payload);
    if (loggedInUser.role === 'JUNIOR_ADMIN' && payload.employee) {
        await employee_model_1.default.findByIdAndUpdate(payload.employee, { user: newUser._id });
    }
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.CREATED,
        success: true,
        message: 'User created successfully',
        data: newUser,
    });
});
UserController.getUserById = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d, _e, _f, _g;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    if (!id) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, 'Request Failed', 'User ID is required');
    }
    const userId = Array.isArray(id) ? id[0] : id;
    const user = await user_service_1.UserService.findUserById(userId);
    if (loggedInUser.role !== 'SUPER_ADMIN' &&
        ((_c = (_b = user.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'You cannot access this user');
    }
    if (loggedInUser.role === 'ADMIN' &&
        user.role !== 'JUNIOR_ADMIN' &&
        user.role !== 'HR') {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'ADMIN can only access JUNIOR_ADMIN/HR profiles');
    }
    if (loggedInUser.role === 'JUNIOR_ADMIN') {
        const allowedRoles = ['JUNIOR_ADMIN', 'HR', 'EMPLOYEE'];
        if (!allowedRoles.includes(user.role)) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'JUNIOR_ADMIN can only access JUNIOR_ADMIN/HR/EMPLOYEE profiles');
        }
        if (((_f = (_e = user.branch) === null || _e === void 0 ? void 0 : _e._id) === null || _f === void 0 ? void 0 : _f.toString()) !== ((_g = loggedInUser.branch) === null || _g === void 0 ? void 0 : _g.toString())) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'You can only access employees from your branch');
        }
    }
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: 'User fetched successfully',
        data: user,
    });
});
UserController.getUserList = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { page, limit, role, search, company } = req.query;
    const loggedInUser = res.locals.user;
    const filter = { isDeleted: false };
    if (loggedInUser.role !== 'SUPER_ADMIN') {
        filter.company = loggedInUser.company;
    }
    if (loggedInUser.role === 'ADMIN') {
        filter.role = { $in: ['JUNIOR_ADMIN', 'HR'] };
    }
    else if (loggedInUser.role === 'JUNIOR_ADMIN' ||
        loggedInUser.role === 'BRANCH_ADMIN' ||
        (loggedInUser.role === 'HR' && loggedInUser.branch)) {
        filter.role = { $in: ['JUNIOR_ADMIN', 'HR', 'EMPLOYEE'] };
        filter.branch = loggedInUser.branch;
    }
    else if (role) {
        filter.role = role;
    }
    if (loggedInUser.role === 'SUPER_ADMIN' && company) {
        filter.company = company;
    }
    if (search) {
        filter['$or'] = [
            { name: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
            { phone: { $regex: search, $options: 'i' } },
        ];
    }
    const result = await user_service_1.UserService.findUserList(filter, {
        page: Number(page) || 1,
        limit: Number(limit) || 10,
    });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: 'Users fetched successfully',
        data: result,
    });
});
UserController.updateUser = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d, _e, _f, _g;
    const { id } = req.params;
    const payload = req.body;
    const loggedInUser = res.locals.user;
    if (!id) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, 'Request Failed', 'User ID is required');
    }
    const userId = Array.isArray(id) ? id[0] : id;
    const existingUser = await user_service_1.UserService.findUserById(userId);
    if (loggedInUser.role !== 'SUPER_ADMIN' &&
        ((_c = (_b = existingUser.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'You cannot update this user');
    }
    if (payload.role === 'SUPER_ADMIN') {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Permission Denied', 'Cannot assign SUPER_ADMIN role');
    }
    if (loggedInUser.role === 'ADMIN') {
        if (existingUser.role !== 'JUNIOR_ADMIN' && existingUser.role !== 'HR') {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'ADMIN can only update JUNIOR_ADMIN/HR profiles');
        }
        payload.company = loggedInUser.company;
    }
    else if (loggedInUser.role === 'JUNIOR_ADMIN') {
        const allowedRoles = ['JUNIOR_ADMIN', 'HR', 'EMPLOYEE'];
        if (!allowedRoles.includes(existingUser.role)) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'JUNIOR_ADMIN can only update JUNIOR_ADMIN/HR/EMPLOYEE users');
        }
        if (((_f = (_e = existingUser.branch) === null || _e === void 0 ? void 0 : _e._id) === null || _f === void 0 ? void 0 : _f.toString()) !== ((_g = loggedInUser.branch) === null || _g === void 0 ? void 0 : _g.toString())) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'You can only update employees from your branch');
        }
        if (payload.role && !allowedRoles.includes(payload.role)) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'You can only assign JUNIOR_ADMIN/HR/EMPLOYEE roles');
        }
        payload.company = loggedInUser.company;
        payload.branch = loggedInUser.branch;
    }
    const updatedUser = await user_service_1.UserService.updateUser({ _id: userId }, payload);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: 'User updated successfully',
        data: updatedUser,
    });
});
UserController.resetUserPassword = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d, _e, _f, _g;
    const { id } = req.params;
    const { password, confirmPassword } = req.body;
    const loggedInUser = res.locals.user;
    if (!id) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, 'Request Failed', 'User ID is required');
    }
    if (password !== confirmPassword) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, 'Request Failed', 'Passwords do not match');
    }
    const userId = Array.isArray(id) ? id[0] : id;
    const existingUser = await user_service_1.UserService.findUserById(userId);
    if (loggedInUser.role !== 'SUPER_ADMIN' &&
        ((_c = (_b = existingUser.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'You cannot reset password for this user');
    }
    if (loggedInUser.role === 'ADMIN') {
        if (existingUser.role !== 'JUNIOR_ADMIN' && existingUser.role !== 'HR') {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'ADMIN can only reset JUNIOR_ADMIN/HR passwords');
        }
    }
    else if (loggedInUser.role === 'JUNIOR_ADMIN') {
        const allowedRoles = ['JUNIOR_ADMIN', 'HR', 'EMPLOYEE'];
        if (!allowedRoles.includes(existingUser.role)) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'JUNIOR_ADMIN can only reset JUNIOR_ADMIN/HR/EMPLOYEE passwords');
        }
        if (((_f = (_e = existingUser.branch) === null || _e === void 0 ? void 0 : _e._id) === null || _f === void 0 ? void 0 : _f.toString()) !== ((_g = loggedInUser.branch) === null || _g === void 0 ? void 0 : _g.toString())) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'You can only reset passwords for your branch users');
        }
    }
    await user_service_1.UserService.updateUser({ _id: userId }, { password });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: 'Password reset successfully',
        data: { _id: userId },
    });
});
UserController.deleteUser = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d, _e, _f, _g;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    if (!id) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, 'Request Failed', 'User ID is required');
    }
    const userId = Array.isArray(id) ? id[0] : id;
    const existingUser = await user_service_1.UserService.findUserById(userId);
    if (loggedInUser.role !== 'SUPER_ADMIN' &&
        ((_c = (_b = existingUser.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'You cannot delete this user');
    }
    if (loggedInUser.role === 'ADMIN' &&
        existingUser.role !== 'JUNIOR_ADMIN' &&
        existingUser.role !== 'HR') {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'ADMIN can only delete JUNIOR_ADMIN/HR profiles');
    }
    if (loggedInUser.role === 'JUNIOR_ADMIN') {
        const allowedRoles = ['JUNIOR_ADMIN', 'HR', 'EMPLOYEE'];
        if (!allowedRoles.includes(existingUser.role)) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'JUNIOR_ADMIN can only delete JUNIOR_ADMIN/HR/EMPLOYEE users');
        }
        if (((_f = (_e = existingUser.branch) === null || _e === void 0 ? void 0 : _e._id) === null || _f === void 0 ? void 0 : _f.toString()) !== ((_g = loggedInUser.branch) === null || _g === void 0 ? void 0 : _g.toString())) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, 'Forbidden', 'You can only delete employees from your branch');
        }
    }
    const user = await user_service_1.UserService.deleteUserById(userId);
    if (existingUser.role === 'EMPLOYEE') {
        await employee_model_1.default.findOneAndUpdate({ user: userId }, { $unset: { user: 1 } });
    }
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: 'User deleted successfully',
        data: user,
    });
});
UserController.countUsers = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { role } = req.query;
    const loggedInUser = res.locals.user;
    const filter = { isDeleted: false };
    if (loggedInUser.role !== 'SUPER_ADMIN') {
        filter.company = loggedInUser.company;
    }
    if (loggedInUser.role === 'ADMIN') {
        filter.role = { $in: ['JUNIOR_ADMIN', 'HR'] };
    }
    else if (loggedInUser.role === 'JUNIOR_ADMIN' ||
        loggedInUser.role === 'BRANCH_ADMIN' ||
        (loggedInUser.role === 'HR' && loggedInUser.branch)) {
        filter.role = { $in: ['JUNIOR_ADMIN', 'HR', 'EMPLOYEE'] };
        filter.branch = loggedInUser.branch;
    }
    else if (role) {
        filter.role = role;
    }
    const total = await user_service_1.UserService.countUsers(filter);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: 'Users count fetched successfully',
        data: { total },
    });
});
