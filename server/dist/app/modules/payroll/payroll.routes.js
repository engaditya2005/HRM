"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createPayrollRoutes = createPayrollRoutes;
const express_1 = require("express");
const payroll_controller_1 = require("./payroll.controller");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
function createPayrollRoutes(_cache) {
    const router = (0, express_1.Router)();
    router.use(jwtAuth_middleware_1.verifyToken);
    /* ============================= */
    /*     EMPLOYEE SELF SERVICE     */
    /* ============================= */
    // Get my payslips
    router.get("/my", payroll_controller_1.PayrollController.getMyPayslips);
    /* ============================= */
    /*     ADMIN ROUTES              */
    /* ============================= */
    // Generate single payroll
    router.post("/generate", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, jwtAuth_middleware_1.checkPermission)("PAYROLL_GENERATE"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        body: zod_1.z.object({
            employee: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid employee ID",
            }),
            month: zod_1.z.number().min(1).max(12),
            year: zod_1.z.number().min(2020).max(2100),
        }),
    })), payroll_controller_1.PayrollController.generatePayroll);
    // Bulk generate payroll
    router.post("/bulk-generate", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, jwtAuth_middleware_1.checkPermission)("PAYROLL_GENERATE"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        body: zod_1.z.object({
            company: zod_1.z.string().optional(),
            month: zod_1.z.number().min(1).max(12),
            year: zod_1.z.number().min(2020).max(2100),
        }),
    })), payroll_controller_1.PayrollController.bulkGeneratePayroll);
    // Get all payrolls
    router.get("/", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN", "JUNIOR_ADMIN"), (0, jwtAuth_middleware_1.checkPermission)("PAYROLL_VIEW"), payroll_controller_1.PayrollController.getAllPayrolls);
    // Get payroll summary
    router.get("/summary", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), payroll_controller_1.PayrollController.getPayrollSummary);
    // Download payslip PDF
    router.get("/:id/payslip", (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid payroll ID",
            }),
        }),
    })), payroll_controller_1.PayrollController.downloadPayslip);
    // Get payroll by ID
    router.get("/:id", (0, jwtAuth_middleware_1.checkPermission)("PAYROLL_VIEW"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid payroll ID",
            }),
        }),
    })), payroll_controller_1.PayrollController.getPayrollById);
    // Update payroll
    router.put("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, jwtAuth_middleware_1.checkPermission)("PAYROLL_UPDATE"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid payroll ID",
            }),
        }),
    })), payroll_controller_1.PayrollController.updatePayroll);
    // Approve payroll
    router.patch("/:id/approve", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid payroll ID",
            }),
        }),
    })), payroll_controller_1.PayrollController.approvePayroll);
    // Mark as paid
    router.patch("/:id/paid", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
        params: zod_1.z.object({
            id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
                message: "Invalid payroll ID",
            }),
        }),
        body: zod_1.z.object({
            paymentMethod: zod_1.z.enum(["Bank Transfer", "Cash", "Cheque"]),
            transactionId: zod_1.z.string().optional(),
        }),
    })), payroll_controller_1.PayrollController.markAsPaid);
    return router;
}
