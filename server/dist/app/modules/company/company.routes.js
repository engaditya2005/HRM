"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const company_controller_1 = require("./company.controller");
const company_validation_1 = require("./company.validation");
const jwtAuth_middleware_1 = require("../../middleware/jwtAuth.middleware");
const auth_middleware_1 = require("../../middleware/auth.middleware");
const zod_1 = require("zod");
const mongoose_1 = __importDefault(require("mongoose"));
const router = (0, express_1.Router)();
// All routes require authentication
router.use(jwtAuth_middleware_1.verifyToken);
/* ============================= */
/*        COMPANY ADMIN          */
/* ============================= */
// Get my company - ADMIN only
router.get("/self", (0, jwtAuth_middleware_1.authorizeRoles)("ADMIN"), company_controller_1.CompanyController.getMyCompany);
// Update my company location - ADMIN only
router.put("/self", (0, jwtAuth_middleware_1.authorizeRoles)("ADMIN"), (0, auth_middleware_1.validateRequest)(company_validation_1.CompanyValidations.updateCompanySelfValidationSchema), company_controller_1.CompanyController.updateMyCompany);
/* ============================= */
/*       SUPER ADMIN ONLY        */
/* ============================= */
// Create company - SUPER_ADMIN only
router.post("/", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN"), (0, auth_middleware_1.validateRequest)(company_validation_1.CompanyValidations.createCompanyValidationSchema), company_controller_1.CompanyController.createCompany);
// Get all companies - SUPER_ADMIN only
router.get("/", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN"), company_controller_1.CompanyController.getAllCompanies);
// Get companies count - SUPER_ADMIN only
router.get("/count", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN"), company_controller_1.CompanyController.countCompanies);
// Get company by ID - SUPER_ADMIN only
router.get("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid company ID",
        }),
    }),
})), company_controller_1.CompanyController.getCompanyById);
// Update company - SUPER_ADMIN only
router.put("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN", "ADMIN"), (0, auth_middleware_1.validateRequest)(company_validation_1.CompanyValidations.updateCompanyValidationSchema), company_controller_1.CompanyController.updateCompany);
// Delete company - SUPER_ADMIN only
router.delete("/:id", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN"), (0, auth_middleware_1.validateRequest)(zod_1.z.object({
    params: zod_1.z.object({
        id: zod_1.z.string().refine((val) => mongoose_1.default.Types.ObjectId.isValid(val), {
            message: "Invalid company ID",
        }),
    }),
})), company_controller_1.CompanyController.deleteCompany);
// Toggle company status - SUPER_ADMIN only
router.patch("/:id/status", (0, jwtAuth_middleware_1.authorizeRoles)("SUPER_ADMIN"), (0, auth_middleware_1.validateRequest)(company_validation_1.CompanyValidations.toggleStatusValidationSchema), company_controller_1.CompanyController.toggleCompanyStatus);
exports.default = router;
