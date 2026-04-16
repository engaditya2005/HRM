"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MANAGEMENT_ROLES = exports.BRANCH_SCOPED_ROLES = exports.ROLE_HIERARCHY = exports.USER_ROLES = void 0;
exports.isHigherRole = isHigherRole;
exports.USER_ROLES = {
    SUPER_ADMIN: "SUPER_ADMIN",
    ADMIN: "ADMIN",
    BRANCH_ADMIN: "BRANCH_ADMIN",
    JUNIOR_ADMIN: "JUNIOR_ADMIN",
    HR: "HR",
    MANAGER: "MANAGER",
    EMPLOYEE: "EMPLOYEE",
};
exports.ROLE_HIERARCHY = {
    SUPER_ADMIN: 100,
    ADMIN: 80,
    BRANCH_ADMIN: 60,
    JUNIOR_ADMIN: 50,
    HR: 40,
    MANAGER: 30,
    EMPLOYEE: 10,
};
exports.BRANCH_SCOPED_ROLES = new Set([
    exports.USER_ROLES.BRANCH_ADMIN,
    exports.USER_ROLES.JUNIOR_ADMIN,
    exports.USER_ROLES.HR,
    exports.USER_ROLES.MANAGER,
    exports.USER_ROLES.EMPLOYEE,
]);
exports.MANAGEMENT_ROLES = new Set([
    exports.USER_ROLES.SUPER_ADMIN,
    exports.USER_ROLES.ADMIN,
    exports.USER_ROLES.BRANCH_ADMIN,
    exports.USER_ROLES.JUNIOR_ADMIN,
    exports.USER_ROLES.HR,
]);
function isHigherRole(roleA, roleB) {
    return exports.ROLE_HIERARCHY[roleA] > exports.ROLE_HIERARCHY[roleB];
}
