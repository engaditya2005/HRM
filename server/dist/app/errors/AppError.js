"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
class AppError extends Error {
    constructor(statusCode, message, errorMessage, stack = '') {
        super(message); // message property of Error
        this.statusCode = statusCode; // HTTP status code
        this.errorMessage = errorMessage; // Detailed error message
        // Set stack trace
        if (stack) {
            this.stack = stack;
        }
        else {
            Error.captureStackTrace(this, this.constructor);
        }
    }
}
exports.default = AppError;
