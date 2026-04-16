"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TenantRepository = void 0;
const tenant_model_1 = require("./tenant.model");
class TenantRepository {
    findAll() {
        return tenant_model_1.TenantModel.find({ isDeleted: false }).lean();
    }
}
exports.TenantRepository = TenantRepository;
