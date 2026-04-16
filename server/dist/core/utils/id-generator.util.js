"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateEmployeeId = generateEmployeeId;
exports.generatePayrollRef = generatePayrollRef;
exports.generateLeaveRef = generateLeaveRef;
const employee_model_1 = __importDefault(require("../../app/modules/employee/employee.model"));
const mongoose_1 = require("mongoose");
async function generateEmployeeId(companyId) {
    var _a;
    const year = new Date().getFullYear().toString().slice(-2);
    const prefix = `EMP${year}`;
    const latest = await employee_model_1.default.findOne({
        company: new mongoose_1.Types.ObjectId(companyId.toString()),
        employeeId: new RegExp(`^${prefix}`),
        isDeleted: false,
    })
        .sort({ employeeId: -1 })
        .select("employeeId")
        .lean()
        .exec();
    let nextNum = 1;
    if ((_a = latest === null || latest === void 0 ? void 0 : latest.employeeId) === null || _a === void 0 ? void 0 : _a.startsWith(prefix)) {
        const currentNum = parseInt(latest.employeeId.replace(prefix, ""), 10);
        if (!isNaN(currentNum)) {
            nextNum = currentNum + 1;
        }
    }
    const candidateId = `${prefix}${nextNum.toString().padStart(4, "0")}`;
    const exists = await employee_model_1.default.exists({
        company: new mongoose_1.Types.ObjectId(companyId.toString()),
        employeeId: candidateId,
    });
    if (exists) {
        const retryId = `${prefix}${(nextNum + 1).toString().padStart(4, "0")}`;
        return retryId;
    }
    return candidateId;
}
function generatePayrollRef(month) {
    const random = Math.random().toString(36).substring(2, 7).toUpperCase();
    return `PAY-${month.replace("-", "")}-${random}`;
}
function generateLeaveRef() {
    const date = new Date().toISOString().split("T")[0].replace(/-/g, "");
    const random = Math.random().toString(36).substring(2, 7).toUpperCase();
    return `LV-${date}-${random}`;
}
