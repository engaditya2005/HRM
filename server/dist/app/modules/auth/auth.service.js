"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const user_model_1 = __importDefault(require("../user/user.model"));
const env_1 = require("../../config/env");
const AppError_1 = __importDefault(require("../../errors/AppError"));
const axios_1 = require("axios");
const refreshToken_model_1 = __importDefault(require("./refreshToken.model"));
/* ============================= */
/*     TOKEN HELPER FUNCTIONS    */
/* ============================= */
function generateTokens(userId, role, impersonatorId) {
    const accessToken = jsonwebtoken_1.default.sign({ id: userId, role, impersonatorId }, env_1.JWT_SECRET, { expiresIn: "1h" });
    const refreshToken = jsonwebtoken_1.default.sign({ id: userId, impersonatorId }, env_1.JWT_REFRESH_SECRET, { expiresIn: "7d" });
    return { accessToken, refreshToken };
}
async function saveRefreshToken(userId, token) {
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
    await refreshToken_model_1.default.create({ user: userId, token, expiresAt });
}
class AuthService {
    /* =============================
            REGISTER USER
       ============================= */
    static async registerUser(payload) {
        const { name, email, password, phone, role, company } = payload;
        const existingUser = await user_model_1.default.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Registration Failed", "User with this email already exists!");
        }
        if (role === "SUPER_ADMIN") {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Registration Failed", "Cannot register as SUPER_ADMIN!");
        }
        if (role === "ADMIN" && !company) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Registration Failed", "Company is required for Admin registration!");
        }
        const newUser = await user_model_1.default.create({
            name,
            email: email.toLowerCase(),
            password,
            phone,
            role: role || "EMPLOYEE",
            company,
            isActive: true,
            isDeleted: false,
        });
        const { accessToken, refreshToken } = generateTokens(newUser._id.toString(), newUser.role);
        await saveRefreshToken(newUser._id.toString(), refreshToken);
        const userObj = newUser.toObject();
        delete userObj.password;
        return { user: userObj, accessToken, refreshToken };
    }
    /* =============================
            LOGIN USER
       ============================= */
    static async loginUser(payload) {
        const { email, password } = payload;
        const user = await user_model_1.default.findOne({
            email: email.toLowerCase(),
            isDeleted: false,
        }).select("+password");
        if (!user) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Unauthorized, "Login Failed", "Invalid email or password!");
        }
        if (!user.isActive) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Login Failed", "Your account is deactivated. Please contact admin.");
        }
        const isMatch = await bcryptjs_1.default.compare(password, user.password);
        if (!isMatch) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Unauthorized, "Login Failed", "Invalid email or password!");
        }
        const { accessToken, refreshToken } = generateTokens(user._id.toString(), user.role);
        await saveRefreshToken(user._id.toString(), refreshToken);
        const userObj = user.toObject();
        delete userObj.password;
        return { user: userObj, accessToken, refreshToken };
    }
    /* =============================
            REFRESH TOKEN
       ============================= */
    static async refreshToken(incomingRefreshToken) {
        try {
            // 1. Verify JWT signature
            const payload = jsonwebtoken_1.default.verify(incomingRefreshToken, env_1.JWT_REFRESH_SECRET);
            // 2. Check token exists in DB (not logged out)
            const storedToken = await refreshToken_model_1.default.findOne({ token: incomingRefreshToken });
            if (!storedToken) {
                throw new AppError_1.default(axios_1.HttpStatusCode.Unauthorized, "Token Error", "Refresh token has been revoked. Please login again.");
            }
            const user = await user_model_1.default.findById(payload.id);
            if (!user || user.isDeleted) {
                throw new AppError_1.default(axios_1.HttpStatusCode.Unauthorized, "Token Error", "Invalid refresh token!");
            }
            if (!user.isActive) {
                throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Token Error", "Your account is deactivated!");
            }
            // 3. Rotate: delete old token, save new one
            await refreshToken_model_1.default.deleteOne({ token: incomingRefreshToken });
            const { accessToken, refreshToken: newRefreshToken } = generateTokens(user._id.toString(), user.role, payload.impersonatorId);
            await saveRefreshToken(user._id.toString(), newRefreshToken);
            return { accessToken, refreshToken: newRefreshToken };
        }
        catch (error) {
            if (error instanceof AppError_1.default)
                throw error;
            throw new AppError_1.default(axios_1.HttpStatusCode.Unauthorized, "Token Error", "Invalid or expired refresh token!");
        }
    }
    /* =============================
            LOGOUT USER
       ============================= */
    static async logoutUser(refreshToken) {
        if (refreshToken) {
            // Remove from DB to invalidate it
            await refreshToken_model_1.default.deleteOne({ token: refreshToken });
        }
    }
    /* =============================
            GET CURRENT USER
       ============================= */
    static async getCurrentUser(userId) {
        const user = await user_model_1.default.findById(userId)
            .select("-password -__v")
            .populate("company", "name code phone")
            .populate("branch", "name code phone")
            .lean();
        if (!user || user.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "User Error", "User not found!");
        }
        return user;
    }
    /* =============================
            CHANGE PASSWORD
       ============================= */
    static async changePassword(userId, oldPassword, newPassword) {
        const user = await user_model_1.default.findById(userId).select("+password");
        if (!user) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "User Error", "User not found!");
        }
        const isMatch = await bcryptjs_1.default.compare(oldPassword, user.password);
        if (!isMatch) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Password Error", "Current password is incorrect!");
        }
        user.password = newPassword;
        await user.save();
        // Invalidate all existing refresh tokens for security
        await refreshToken_model_1.default.deleteMany({ user: userId });
        return { message: "Password changed successfully" };
    }
    /* =============================
            SWITCH USER (SUPER/COMPANY ADMIN)
       ============================= */
    static async switchUser(actorUserId, targetUserId) {
        var _a, _b, _c;
        const actor = await user_model_1.default.findById(actorUserId).select("-password").lean();
        if (!actor || actor.isDeleted || !actor.isActive) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Unauthorized, "Switch Failed", "Unauthorized session");
        }
        if (actor.role !== "SUPER_ADMIN" && actor.role !== "ADMIN") {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Switch Failed", "Only super admin or company admin can switch accounts");
        }
        if (targetUserId.toString() === actor._id.toString()) {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Switch Failed", "Cannot switch into your own account");
        }
        const targetUser = await user_model_1.default.findById(targetUserId)
            .select("-password -__v")
            .populate("company", "name code")
            .populate("branch", "name code")
            .lean();
        if (!targetUser || targetUser.isDeleted) {
            throw new AppError_1.default(axios_1.HttpStatusCode.NotFound, "Switch Failed", "Target user not found");
        }
        if (!targetUser.isActive) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Switch Failed", "Target user is inactive");
        }
        if (targetUser.role === "SUPER_ADMIN") {
            throw new AppError_1.default(axios_1.HttpStatusCode.BadRequest, "Switch Failed", "Cannot switch into another SUPER_ADMIN");
        }
        if (actor.role === "ADMIN") {
            if (!actor.company) {
                throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Switch Failed", "Company admin must belong to a company");
            }
            if (((_b = (_a = targetUser.company) === null || _a === void 0 ? void 0 : _a._id) === null || _b === void 0 ? void 0 : _b.toString()) !== ((_c = actor.company) === null || _c === void 0 ? void 0 : _c.toString())) {
                throw new AppError_1.default(axios_1.HttpStatusCode.Forbidden, "Switch Failed", "Company admin can only switch users within their own company");
            }
        }
        const { accessToken, refreshToken } = generateTokens(targetUser._id.toString(), targetUser.role, actorUserId);
        await saveRefreshToken(targetUser._id.toString(), refreshToken);
        return { user: targetUser, accessToken, refreshToken };
    }
    /* =============================
            SWITCH BACK (RESTORE)
       ============================= */
    static async switchBack(impersonatorId) {
        const originalUser = await user_model_1.default.findById(impersonatorId)
            .select("-password -__v")
            .populate("company", "name code")
            .populate("branch", "name code")
            .lean();
        if (!originalUser || originalUser.isDeleted || !originalUser.isActive) {
            throw new AppError_1.default(axios_1.HttpStatusCode.Unauthorized, "Restore Failed", "Original user account is no longer available");
        }
        const { accessToken, refreshToken } = generateTokens(originalUser._id.toString(), originalUser.role);
        await saveRefreshToken(originalUser._id.toString(), refreshToken);
        return { user: originalUser, accessToken, refreshToken };
    }
}
exports.AuthService = AuthService;
