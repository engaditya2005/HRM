"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authorizeRoles = authorizeRoles;
exports.checkPermission = checkPermission;
exports.authorizeComposite = authorizeComposite;
const roles_constant_1 = require("../../shared/constants/roles.constant");
const forbidden_error_1 = require("../errors/forbidden.error");
const unauthorized_error_1 = require("../errors/unauthorized.error");
function authorizeRoles(...allowedRoles) {
    return (req, _res, next) => {
        if (!req.user) {
            throw new unauthorized_error_1.UnauthorizedError("Authentication required");
        }
        const userRole = req.user.role;
        if (userRole === roles_constant_1.USER_ROLES.SUPER_ADMIN) {
            return next();
        }
        if (!allowedRoles.includes(userRole)) {
            throw new forbidden_error_1.ForbiddenError(`Role '${userRole}' is not authorized for this action. Required: ${allowedRoles.join(", ")}`);
        }
        next();
    };
}
function checkPermission(...requiredPermissions) {
    return (req, _res, next) => {
        if (!req.user) {
            throw new unauthorized_error_1.UnauthorizedError("Authentication required");
        }
        const userRole = req.user.role;
        if (userRole === roles_constant_1.USER_ROLES.SUPER_ADMIN ||
            userRole === roles_constant_1.USER_ROLES.ADMIN) {
            return next();
        }
        const userPermissions = new Set(req.tenantContext.permissions);
        const missing = requiredPermissions.filter((perm) => !userPermissions.has(perm));
        if (missing.length > 0) {
            throw new forbidden_error_1.ForbiddenError(`Missing required permissions: ${missing.join(", ")}`);
        }
        next();
    };
}
function authorizeComposite(allowedRoles, requiredPermissions) {
    return (req, res, next) => {
        authorizeRoles(...allowedRoles)(req, res, (err) => {
            if (err)
                return next(err);
            checkPermission(...requiredPermissions)(req, res, next);
        });
    };
}
