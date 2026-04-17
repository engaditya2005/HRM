"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tenantContextMiddleware = tenantContextMiddleware;
const unauthorized_error_1 = require("../errors/unauthorized.error");
/**
 * Builds request-scoped tenant context after authenticate.
 * SUPER_ADMIN users typically have no company: tenantId/branchId stay null; they still
 * get a context (userId, role, permissions) so routes like POST /tenants can run.
 */
function tenantContextMiddleware(req, _res, next) {
    var _a, _b, _c, _d, _e;
    const user = req.user;
    if (!user) {
        throw new unauthorized_error_1.UnauthorizedError("Authentication required before tenant context");
    }
    const permissions = (_a = user.permissions) !== null && _a !== void 0 ? _a : [];
    const accessibleDepartments = (_b = user.accessibleDepartments) !== null && _b !== void 0 ? _b : [];
    const context = Object.freeze({
        userId: user._id,
        tenantId: (_c = user.company) !== null && _c !== void 0 ? _c : null,
        branchId: (_d = user.branch) !== null && _d !== void 0 ? _d : null,
        role: user.role,
        permissions: Object.freeze([...permissions]),
        accessibleDepartments: Object.freeze([...accessibleDepartments]),
        allDepartmentsAccess: (_e = user.allDepartmentsAccess) !== null && _e !== void 0 ? _e : true,
        isImpersonating: !!req._impersonating,
        originalUserId: req._originalUserId,
    });
    req.tenantContext = context;
    next();
}
