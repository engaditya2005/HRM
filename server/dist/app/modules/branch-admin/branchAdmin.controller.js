"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BranchAdminController = void 0;
const http_status_1 = __importDefault(require("http-status"));
const catchAsync_1 = require("../../utils/catchAsync");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const branchAdmin_service_1 = require("./branchAdmin.service");
class BranchAdminController {
}
exports.BranchAdminController = BranchAdminController;
_a = BranchAdminController;
BranchAdminController.createStaff = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const loggedInUser = res.locals.user;
    const result = await branchAdmin_service_1.BranchAdminService.createStaff(req.body, loggedInUser);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.CREATED,
        success: true,
        message: "Staff created successfully",
        data: result,
    });
});
