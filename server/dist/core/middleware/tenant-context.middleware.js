"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.tenantContextMiddleware = tenantContextMiddleware;
const unauthorized_error_1 = require("../errors/unauthorized.error");
function tenantContextMiddleware(req, _res, next) {
    var _a, _b;
    const user = req.user;
    if (!user) {
        throw new unauthorized_error_1.UnauthorizedError("Authentication required before tenant context");
    }
    const context = Object.freeze({
        userId: user._id,
        tenantId: (_a = user.company) !== null && _a !== void 0 ? _a : null,
        branchId: (_b = user.branch) !== null && _b !== void 0 ? _b : null,
        role: user.role,
        permissions: Object.freeze([...user.permissions]),
        accessibleDepartments: Object.freeze([...user.accessibleDepartments]),
        allDepartmentsAccess: user.allDepartmentsAccess,
        isImpersonating: !!req._impersonating,
        originalUserId: req._originalUserId,
    });
    req.tenantContext = context;
    next();
}
