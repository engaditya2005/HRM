"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ValidationError = void 0;
const app_error_1 = require("./app.error");
class ValidationError extends app_error_1.AppError {
    constructor(issues) {
        super("Validation failed", 422, "VALIDATION_ERROR");
        this.issues = issues;
    }
}
exports.ValidationError = ValidationError;
