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
        var _a;
        if (!req.user) {
            throw new unauthorized_error_1.UnauthorizedError("Authentication required");
        }
        const userRole = (_a = (0, roles_constant_1.normalizeUserRole)(req.user.role)) !== null && _a !== void 0 ? _a : req.user.role;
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
        var _a, _b;
        if (!req.user) {
            throw new unauthorized_error_1.UnauthorizedError("Authentication required");
        }
        const userRole = (_a = (0, roles_constant_1.normalizeUserRole)(req.user.role)) !== null && _a !== void 0 ? _a : req.user.role;
        const hasCustomAdminRole = !!((_b = req.user) === null || _b === void 0 ? void 0 : _b.adminRole);
        // Legacy admin roles keep broad access, but custom admin templates must honor permissions.
        if (userRole === roles_constant_1.USER_ROLES.SUPER_ADMIN ||
            (!hasCustomAdminRole &&
                (userRole === roles_constant_1.USER_ROLES.ADMIN ||
                    userRole === roles_constant_1.USER_ROLES.BRANCH_ADMIN ||
                    userRole === roles_constant_1.USER_ROLES.JUNIOR_ADMIN ||
                    userRole === roles_constant_1.USER_ROLES.HR))) {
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
