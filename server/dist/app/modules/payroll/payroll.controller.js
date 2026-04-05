"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PayrollController = void 0;
const catchAsync_1 = require("../../utils/catchAsync");
const payroll_service_1 = require("./payroll.service");
const sendResponse_1 = __importDefault(require("../../utils/sendResponse"));
const http_status_1 = __importDefault(require("http-status"));
const AppError_1 = __importDefault(require("../../errors/AppError"));
const axios_1 = require("axios");
const employee_model_1 = __importDefault(require("../employee/employee.model"));
const payslip_generator_1 = require("./payslip.generator");
class PayrollController {
}
exports.PayrollController = PayrollController;
_a = PayrollController;
/* =============================
        GENERATE PAYROLL
   ============================= */
PayrollController.generatePayroll = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b;
    const { employee, month, year } = req.body;
    const loggedInUser = res.locals.user;
    const emp = await employee_model_1.default.findById(employee);
    if (!emp) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee not found!");
    }
    // Tenant isolation
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        emp.company.toString() !== ((_b = loggedInUser.company) === null || _b === void 0 ? void 0 : _b.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    const payroll = await payroll_service_1.PayrollService.generatePayroll(employee, month, year, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.CREATED,
        success: true,
        message: "Payroll generated successfully",
        data: payroll,
    });
});
/* =============================
        BULK GENERATE PAYROLL
   ============================= */
PayrollController.bulkGeneratePayroll = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { month, year } = req.body;
    const loggedInUser = res.locals.user;
    const companyId = loggedInUser.role === "SUPER_ADMIN"
        ? req.body.company
        : loggedInUser.company;
    if (!companyId) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Company is required");
    }
    const result = await payroll_service_1.PayrollService.bulkGeneratePayroll(companyId, month, year, loggedInUser._id, loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)
        ? loggedInUser.branch
        : undefined);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Bulk payroll generation completed",
        data: result,
    });
});
/* =============================
        GET ALL PAYROLLS
   ============================= */
PayrollController.getAllPayrolls = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b;
    const { page, limit, month, year, paymentStatus, employee } = req.query;
    const loggedInUser = res.locals.user;
    const filter = {};
    // Tenant isolation
    if (loggedInUser.role !== "SUPER_ADMIN") {
        filter.company = loggedInUser.company;
    }
    if (loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) {
        filter.branch = loggedInUser.branch;
    }
    // Role-based department restriction for sub-accounts
    if (!loggedInUser.allDepartmentsAccess && ((_b = loggedInUser.accessibleDepartments) === null || _b === void 0 ? void 0 : _b.length) > 0) {
        const deptEmployees = await employee_model_1.default.find({
            company: loggedInUser.company,
            department: { $in: loggedInUser.accessibleDepartments },
            isDeleted: false,
        })
            .select("_id")
            .lean();
        const empIds = deptEmployees.map((e) => e._id);
        if (employee) {
            if (!empIds.map((id) => id.toString()).includes(employee.toString())) {
                filter.employee = { $in: [] };
            }
            else {
                filter.employee = employee;
            }
        }
        else {
            filter.employee = { $in: empIds };
        }
    }
    else if (employee) {
        filter.employee = employee;
    }
    if (month)
        filter.month = Number(month);
    if (year)
        filter.year = Number(year);
    if (paymentStatus)
        filter.paymentStatus = paymentStatus;
    const result = await payroll_service_1.PayrollService.getAllPayrolls(filter, {
        page: Number(page) || 1,
        limit: Number(limit) || 10,
    });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Payrolls fetched successfully",
        data: result,
    });
});
/* =============================
        GET PAYROLL BY ID
   ============================= */
PayrollController.getPayrollById = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d, _e, _f;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    const payroll = await payroll_service_1.PayrollService.getPayrollById(id);
    // Tenant isolation
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = payroll.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    if ((loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)) &&
        ((_e = payroll.branch) === null || _e === void 0 ? void 0 : _e.toString()) !== ((_f = loggedInUser.branch) === null || _f === void 0 ? void 0 : _f.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "You can only access payrolls from your branch");
    }
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Payroll fetched successfully",
        data: payroll,
    });
});
/* =============================
        UPDATE PAYROLL
   ============================= */
PayrollController.updatePayroll = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d;
    const { id } = req.params;
    const payload = req.body;
    const loggedInUser = res.locals.user;
    const existingPayroll = await payroll_service_1.PayrollService.getPayrollById(id);
    // Tenant isolation
    if (loggedInUser.role !== "SUPER_ADMIN" &&
        ((_c = (_b = existingPayroll.company) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== ((_d = loggedInUser.company) === null || _d === void 0 ? void 0 : _d.toString())) {
        throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
    }
    if (existingPayroll.paymentStatus === "Paid") {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Cannot update paid payroll!");
    }
    const payroll = await payroll_service_1.PayrollService.updatePayroll(id, payload);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Payroll updated successfully",
        data: payroll,
    });
});
/* =============================
        APPROVE PAYROLL
   ============================= */
PayrollController.approvePayroll = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    const payroll = await payroll_service_1.PayrollService.approvePayroll(id, loggedInUser._id);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Payroll approved successfully",
        data: payroll,
    });
});
/* =============================
        MARK AS PAID
   ============================= */
PayrollController.markAsPaid = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { id } = req.params;
    const { paymentMethod, transactionId } = req.body;
    const payroll = await payroll_service_1.PayrollService.markAsPaid(id, {
        paymentMethod,
        transactionId,
    });
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Payroll marked as paid successfully",
        data: payroll,
    });
});
/* =============================
        GET MY PAYSLIPS
   ============================= */
PayrollController.getMyPayslips = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { year } = req.query;
    const loggedInUser = res.locals.user;
    const employee = await employee_model_1.default.findOne({ user: loggedInUser._id });
    if (!employee) {
        throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Request Failed", "Employee profile not found!");
    }
    const payslips = await payroll_service_1.PayrollService.getEmployeePayslips(employee._id, year ? Number(year) : undefined);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Payslips fetched successfully",
        data: payslips,
    });
});
/* =============================
        GET PAYROLL SUMMARY
   ============================= */
PayrollController.getPayrollSummary = (0, catchAsync_1.catchAsync)(async (req, res) => {
    const { month, year } = req.query;
    const loggedInUser = res.locals.user;
    const companyId = loggedInUser.role === "SUPER_ADMIN"
        ? req.query.company
        : loggedInUser.company;
    if (!companyId) {
        throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Request Failed", "Company is required");
    }
    const currentDate = new Date();
    const monthNum = month ? Number(month) : currentDate.getMonth() + 1;
    const yearNum = year ? Number(year) : currentDate.getFullYear();
    const summary = await payroll_service_1.PayrollService.getPayrollSummary(companyId, monthNum, yearNum, loggedInUser.role === "JUNIOR_ADMIN" ||
        loggedInUser.role === "BRANCH_ADMIN" ||
        (loggedInUser.role === "HR" && loggedInUser.branch)
        ? loggedInUser.branch
        : undefined);
    (0, sendResponse_1.default)(res, {
        statusCode: http_status_1.default.OK,
        success: true,
        message: "Payroll summary fetched successfully",
        data: summary,
    });
});
/* =============================
        DOWNLOAD PAYSLIP (PDF)
   ============================= */
PayrollController.downloadPayslip = (0, catchAsync_1.catchAsync)(async (req, res) => {
    var _b, _c, _d, _e, _f;
    const { id } = req.params;
    const loggedInUser = res.locals.user;
    const payroll = await payroll_service_1.PayrollService.getPayrollById(id);
    // Tenant isolation — employees can only download their own payslip
    if (loggedInUser.role === "EMPLOYEE") {
        const employee = await employee_model_1.default.findOne({ user: loggedInUser._id });
        if (!employee || ((_c = (_b = payroll.employee) === null || _b === void 0 ? void 0 : _b._id) === null || _c === void 0 ? void 0 : _c.toString()) !== employee._id.toString()) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
        }
    }
    else if (loggedInUser.role !== "SUPER_ADMIN") {
        if (((_e = (_d = payroll.company) === null || _d === void 0 ? void 0 : _d._id) === null || _e === void 0 ? void 0 : _e.toString()) !== ((_f = loggedInUser.company) === null || _f === void 0 ? void 0 : _f.toString())) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Forbidden", "Access denied");
        }
    }
    (0, payslip_generator_1.generatePayslipPDF)(payroll, res);
});
