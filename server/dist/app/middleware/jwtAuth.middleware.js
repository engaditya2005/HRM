"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkPermission = exports.authorizeRoles = exports.verifyToken = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
const user_model_1 = __importDefault(require("../modules/user/user.model"));
/**
 * Verify JWT Token and attach user to res.locals.user
 */
const verifyToken = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: No token provided",
            });
        }
        const token = authHeader.split(" ")[1];
        const decoded = jsonwebtoken_1.default.verify(token, env_1.JWT_SECRET);
        // Fetch user from DB
        const user = await user_model_1.default.findById(decoded.id)
            .select("-password -__v")
            .lean();
        if (!user || user.isDeleted) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: User not found",
            });
        }
        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "Forbidden: Your account is deactivated",
            });
        }
        // Attach user to res.locals
        res.locals.user = user;
        if (decoded.impersonatorId) {
            res.locals.impersonatorId = decoded.impersonatorId;
        }
        next();
    }
    catch (error) {
        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Token expired",
            });
        }
        return res.status(401).json({
            success: false,
            message: "Unauthorized: Invalid token",
        });
    }
};
exports.verifyToken = verifyToken;
/**
 * Role-based authorization middleware
 * @param allowedRoles - Array of roles allowed to access the route
 */
const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        const user = res.locals.user;
        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Please login first",
            });
        }
        if (!allowedRoles.includes(user.role)) {
            return res.status(403).json({
                success: false,
                message: `Forbidden: Only ${allowedRoles.join(", ")} can access this resource`,
            });
        }
        next();
    };
};
exports.authorizeRoles = authorizeRoles;
/**
 * Check if user has specific permission (for JUNIOR_ADMIN)
 * @param requiredPermission - Permission required to access the route
 */
const checkPermission = (requiredPermission) => {
    return (req, res, next) => {
        const user = res.locals.user;
        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Please login first",
            });
        }
        // SUPER_ADMIN, ADMIN, and HR have all permissions
        if (user.role === "SUPER_ADMIN" ||
            user.role === "ADMIN" ||
            user.role === "HR") {
            return next();
        }
        // Backward compatibility:
        // Treat JUNIOR_ADMIN and BRANCH_ADMIN as branch-level admin for common views.
        // This prevents UI breakage for old accounts where permissions were not assigned.
        if ((user.role === "JUNIOR_ADMIN" || user.role === "BRANCH_ADMIN") &&
            (requiredPermission === "EMPLOYEE_VIEW" ||
                requiredPermission === "ATTENDANCE_VIEW" ||
                requiredPermission === "EMPLOYEE_UPDATE")) {
            return next();
        }
        // Branch-level attendance should not be blocked by missing permission flags
        if ((user.role === "JUNIOR_ADMIN" || user.role === "BRANCH_ADMIN") &&
            (requiredPermission === "ATTENDANCE_VIEW" || requiredPermission === "ATTENDANCE_MARK")) {
            return next();
        }
        // Check specific permission for JUNIOR_ADMIN
        if (user.permissions &&
            (user.permissions.includes("ALL") ||
                user.permissions.includes(requiredPermission))) {
            return next();
        }
        return res.status(403).json({
            success: false,
            message: `Forbidden: You don't have '${requiredPermission}' permission`,
        });
    };
};
exports.checkPermission = checkPermission;
