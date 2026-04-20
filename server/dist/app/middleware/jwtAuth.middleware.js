"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkPermission = exports.authorizeRoles = exports.verifyToken = void 0;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const mongoose_1 = require("mongoose");
const env_config_1 = require("../../core/config/env.config");
const user_model_1 = __importDefault(require("../modules/user/user.model"));
const roles_constant_1 = require("../../shared/constants/roles.constant");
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
        const decoded = jsonwebtoken_1.default.verify(token, env_config_1.env.JWT_SECRET);
        const tokenUserId = decoded.userId || decoded.id;
        if (!tokenUserId || !mongoose_1.Types.ObjectId.isValid(tokenUserId)) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Invalid token payload",
            });
        }
        const user = await user_model_1.default.findOne({
            _id: new mongoose_1.Types.ObjectId(tokenUserId),
            isActive: true,
            isDeleted: false,
        })
            .select("-password -__v")
            .lean();
        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: User not found",
            });
        }
        if (user.passwordChangedAt &&
            new Date(user.passwordChangedAt).getTime() / 1000 > decoded.iat) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Session invalid. Please log in again.",
            });
        }
        const normalizedRole = (0, roles_constant_1.normalizeUserRole)(user.role);
        res.locals.user = normalizedRole ? { ...user, role: normalizedRole } : user;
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
const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        var _a;
        const user = res.locals.user;
        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Please login first",
            });
        }
        const userRole = (_a = (0, roles_constant_1.normalizeUserRole)(user.role)) !== null && _a !== void 0 ? _a : user.role;
        if (!allowedRoles.includes(userRole)) {
            return res.status(403).json({
                success: false,
                message: `Forbidden: Only ${allowedRoles.join(", ")} can access this resource`,
            });
        }
        next();
    };
};
exports.authorizeRoles = authorizeRoles;
const checkPermission = (requiredPermission) => {
    return (req, res, next) => {
        var _a;
        const user = res.locals.user;
        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Unauthorized: Please login first",
            });
        }
        const userRole = (_a = (0, roles_constant_1.normalizeUserRole)(user.role)) !== null && _a !== void 0 ? _a : user.role;
        if (userRole === "SUPER_ADMIN" ||
            userRole === "ADMIN" ||
            userRole === "HR") {
            return next();
        }
        if ((userRole === "JUNIOR_ADMIN" || userRole === "BRANCH_ADMIN") &&
            (requiredPermission === "EMPLOYEE_VIEW" ||
                requiredPermission === "ATTENDANCE_VIEW" ||
                requiredPermission === "EMPLOYEE_UPDATE")) {
            return next();
        }
        if ((userRole === "JUNIOR_ADMIN" || userRole === "BRANCH_ADMIN") &&
            (requiredPermission === "ATTENDANCE_VIEW" || requiredPermission === "ATTENDANCE_MARK")) {
            return next();
        }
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
