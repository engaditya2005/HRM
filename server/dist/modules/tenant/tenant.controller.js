"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TenantController = void 0;
const tenant_service_1 = require("./tenant.service");
class TenantController {
    static async list(_req, res) {
        const data = await tenant_service_1.TenantService.list();
        res.status(200).json({ success: true, message: "Tenants fetched", data });
    }
}
exports.TenantController = TenantController;
