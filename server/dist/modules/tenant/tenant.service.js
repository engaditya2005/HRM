"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TenantService = void 0;
const tenant_repository_1 = require("./tenant.repository");
const repository = new tenant_repository_1.TenantRepository();
class TenantService {
    static list() {
        return repository.findAll();
    }
}
exports.TenantService = TenantService;
