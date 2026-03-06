"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const sendResponse = (res, options) => {
    const { statusCode, success, message, data } = options;
    res.status(statusCode).json({
        success,
        message,
        data: data || null,
    });
};
exports.default = sendResponse;
