"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ShiftRepository = void 0;
const mongoose_1 = require("mongoose");
const base_repository_1 = require("../../../shared/base.repository");
const shift_model_1 = __importDefault(require("./shift.model"));
class ShiftRepository extends base_repository_1.BaseRepository {
    constructor() {
        super(shift_model_1.default, "Shift");
    }
    async findByName(ctx, name, excludeId) {
        const filter = {
            name,
        };
        if (excludeId) {
            filter._id = { $ne: new mongoose_1.Types.ObjectId(excludeId.toString()) };
        }
        return this.findOne(ctx, filter);
    }
    async findByCode(ctx, code, excludeId) {
        const filter = {
            code,
        };
        if (excludeId) {
            filter._id = { $ne: new mongoose_1.Types.ObjectId(excludeId.toString()) };
        }
        return this.findOne(ctx, filter);
    }
    async unsetDefault(ctx) {
        const scoped = this.scopedFilter(ctx);
        await this.model.updateMany(scoped, { $set: { isDefault: false } }).exec();
    }
    async findDropdown(ctx, filter = {}) {
        const scoped = this.scopedFilter(ctx, filter);
        return this.model
            .find(scoped)
            .select("name code startTime endTime isNightShift")
            .sort({ name: 1 })
            .limit(1000)
            .lean()
            .exec();
    }
}
exports.ShiftRepository = ShiftRepository;
