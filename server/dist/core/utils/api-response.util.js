"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiResponse = void 0;
class ApiResponse {
    static ok(res, data, message = "Success") {
        const body = {
            success: true,
            message,
            data,
            requestId: res.req.requestId,
        };
        return res.status(200).json(body);
    }
    static created(res, data, message = "Resource created successfully") {
        const body = {
            success: true,
            message,
            data,
            requestId: res.req.requestId,
        };
        return res.status(201).json(body);
    }
    static paginated(res, data, pagination, message = "Success") {
        const body = {
            success: true,
            message,
            data,
            pagination,
            requestId: res.req.requestId,
        };
        return res.status(200).json(body);
    }
    static noContent(res) {
        return res.status(204).send();
    }
    static error(res, statusCode, message, errors, code) {
        const body = {
            success: false,
            message,
            errors,
            meta: code ? { code } : undefined,
            requestId: res.req.requestId,
        };
        return res.status(statusCode).json(body);
    }
}
exports.ApiResponse = ApiResponse;
