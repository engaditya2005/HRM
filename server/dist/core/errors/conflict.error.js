"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConflictError = void 0;
const app_error_1 = require("./app.error");
class ConflictError extends app_error_1.AppError {
    constructor(message = "Resource already exists") {
        super(message, 409, "CONFLICT");
    }
}
exports.ConflictError = ConflictError;
