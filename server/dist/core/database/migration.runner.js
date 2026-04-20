"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runMigrations = runMigrations;
const shift_model_1 = __importDefault(require("../../app/modules/shift/shift.model"));
async function runMigrations() {
    // Keep this migration focused and idempotent.
    // It upgrades legacy shift indexes so branch-scoped shifts can reuse the same
    // name/code inside the same company while still staying unique per branch.
    await shift_model_1.default.syncIndexes();
}
