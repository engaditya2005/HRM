"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authorizeSuperAdmin = exports.authenticate = exports.validateRequest = void 0;
/* Validate request using Zod schema */
const validateRequest = (schema) => {
    return (req, res, next) => {
        try {
            schema.parse({
                body: req.body,
                query: req.query,
                params: req.params,
            });
            next();
        }
        catch (error) {
            return res.status(400).json({
                success: false,
                message: "Validation failed",
                errors: error.errors || error.message,
            });
        }
    };
};
exports.validateRequest = validateRequest;
/* Authenticate user */
const authenticate = (req, res, next) => {
    const user = res.locals.user;
    if (!user) {
        return res.status(401).json({
            success: false,
            message: "Unauthorized: Please login",
        });
    }
    next();
};
exports.authenticate = authenticate;
/* Authorize SUPER_ADMIN only */
const authorizeSuperAdmin = (req, res, next) => {
    const user = res.locals.user;
    if (!user || user.role !== "SUPER_ADMIN") {
        return res.status(403).json({
            success: false,
            message: "Forbidden: Only SUPER_ADMIN can perform this action",
        });
    }
    next();
};
exports.authorizeSuperAdmin = authorizeSuperAdmin;
