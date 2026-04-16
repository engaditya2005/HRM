"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TenantRepository = void 0;
const tenant_model_1 = __importDefault(require("./tenant.model"));
class TenantRepository {
    async findAllActive() {
        return tenant_model_1.default.find({ isDeleted: false }).lean().exec();
    }
    async count(filter) {
        return tenant_model_1.default.countDocuments({ ...filter, isDeleted: false }).exec();
    }
    async findById(id) {
        return tenant_model_1.default.findById(id).select("-__v").populate("createdBy", "name email").lean().exec();
    }
}
exports.TenantRepository = TenantRepository;
