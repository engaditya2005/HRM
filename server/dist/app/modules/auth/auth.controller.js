"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthController = void 0;
const auth_service_1 = require("./auth.service");
/* ============================= */
/*     COOKIE CONFIG             */
/* ============================= */
const REFRESH_TOKEN_COOKIE = "hrm_refresh_token";
const cookieOptions = {
    httpOnly: true, // not accessible via JS — blocks XSS
    sameSite: "lax", // CSRF protection - allows cookies on top-level navigation
    secure: process.env.NODE_ENV === "production" ? true : false, // HTTPS only in prod
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    path: "/",
};
class AuthController {
    /* =============================
            REGISTER USER
       ============================= */
    static async register(req, res) {
        try {
            const payload = req.body;
            const { user, accessToken, refreshToken } = await auth_service_1.AuthService.registerUser(payload);
            // Set refresh token as httpOnly cookie
            res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, cookieOptions);
            res.status(201).json({
                success: true,
                message: "Registration successful ✅",
                data: {
                    user: {
                        _id: user._id,
                        name: user.name,
                        email: user.email,
                        role: user.role,
                        permissions: user.permissions,
                    },
                    tokens: { accessToken }, // refreshToken only in cookie, NOT in body
                },
            });
        }
        catch (err) {
            const statusCode = err.statusCode || 400;
            res.status(statusCode).json({
                success: false,
                message: err.errorMessage || err.message || "Registration failed",
            });
        }
    }
    /* =============================
            LOGIN USER
       ============================= */
    static async login(req, res) {
        try {
            const payload = req.body;
            const { user, accessToken, refreshToken } = await auth_service_1.AuthService.loginUser(payload);
            // Set refresh token as httpOnly cookie
            res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, cookieOptions);
            res.status(200).json({
                success: true,
                message: "Login successful ✅",
                data: {
                    user: {
                        _id: user._id,
                        name: user.name,
                        email: user.email,
                        role: user.role,
                        company: user.company,
                        permissions: user.permissions,
                    },
                    tokens: { accessToken }, // refreshToken only in cookie, NOT in body
                },
            });
        }
        catch (err) {
            const statusCode = err.statusCode || 401;
            res.status(statusCode).json({
                success: false,
                message: err.errorMessage || err.message || "Login failed",
            });
        }
    }
    /* =============================
            REFRESH TOKEN
       ============================= */
    static async refreshToken(req, res) {
        var _a, _b;
        try {
            // Read from cookie first, fallback to body (backward compat)
            const incomingToken = ((_a = req.cookies) === null || _a === void 0 ? void 0 : _a[REFRESH_TOKEN_COOKIE]) || ((_b = req.body) === null || _b === void 0 ? void 0 : _b.refreshToken);
            if (!incomingToken) {
                return res.status(401).json({
                    success: false,
                    message: "Refresh token is required",
                });
            }
            const { accessToken, refreshToken: newRefreshToken } = await auth_service_1.AuthService.refreshToken(incomingToken);
            // Rotate: set new refresh token cookie
            res.cookie(REFRESH_TOKEN_COOKIE, newRefreshToken, cookieOptions);
            res.status(200).json({
                success: true,
                message: "Token refreshed ✅",
                data: { tokens: { accessToken } },
            });
        }
        catch (err) {
            const statusCode = err.statusCode || 401;
            // Clear invalid cookie
            res.clearCookie(REFRESH_TOKEN_COOKIE, { path: "/" });
            res.status(statusCode).json({
                success: false,
                message: err.errorMessage || err.message || "Invalid refresh token",
            });
        }
    }
    /* =============================
            GET CURRENT USER (ME)
       ============================= */
    static async getMe(_req, res) {
        try {
            const loggedInUser = res.locals.user;
            if (!loggedInUser) {
                return res.status(401).json({ success: false, message: "Unauthorized: Please login" });
            }
            const user = await auth_service_1.AuthService.getCurrentUser(loggedInUser._id);
            res.status(200).json({
                success: true,
                message: "User fetched successfully",
                data: { user },
            });
        }
        catch (err) {
            const statusCode = err.statusCode || 500;
            res.status(statusCode).json({
                success: false,
                message: err.errorMessage || err.message || "Failed to get user",
            });
        }
    }
    /* =============================
            CHANGE PASSWORD
       ============================= */
    static async changePassword(req, res) {
        try {
            const loggedInUser = res.locals.user;
            const { oldPassword, newPassword, confirmPassword } = req.body;
            if (!loggedInUser) {
                return res.status(401).json({ success: false, message: "Unauthorized: Please login" });
            }
            if (newPassword !== confirmPassword) {
                return res.status(400).json({ success: false, message: "New password and confirm password do not match" });
            }
            await auth_service_1.AuthService.changePassword(loggedInUser._id, oldPassword, newPassword);
            // Clear refresh token cookie — force re-login after password change
            res.clearCookie(REFRESH_TOKEN_COOKIE, { path: "/" });
            res.status(200).json({ success: true, message: "Password changed successfully ✅" });
        }
        catch (err) {
            const statusCode = err.statusCode || 400;
            res.status(statusCode).json({
                success: false,
                message: err.errorMessage || err.message || "Failed to change password",
            });
        }
    }
    /* =============================
            LOGOUT
       ============================= */
    static async logout(req, res) {
        var _a, _b;
        try {
            const refreshToken = ((_a = req.cookies) === null || _a === void 0 ? void 0 : _a[REFRESH_TOKEN_COOKIE]) || ((_b = req.body) === null || _b === void 0 ? void 0 : _b.refreshToken);
            await auth_service_1.AuthService.logoutUser(refreshToken || "");
        }
        catch {
            // silently ignore errors during logout
        }
        finally {
            res.clearCookie(REFRESH_TOKEN_COOKIE, { path: "/" });
            res.status(200).json({ success: true, message: "Logged out successfully ✅" });
        }
    }
    /* =============================
            SWITCH USER (SUPER ADMIN)
       ============================= */
    static async switchUser(req, res) {
        try {
            const loggedInUser = res.locals.user;
            const rawUserId = req.params.userId;
            const targetUserId = Array.isArray(rawUserId) ? rawUserId[0] : rawUserId;
            if (!loggedInUser) {
                return res.status(401).json({ success: false, message: "Unauthorized: Please login" });
            }
            if (!targetUserId) {
                return res.status(400).json({ success: false, message: "Target user ID is required" });
            }
            const { user, accessToken, refreshToken } = await auth_service_1.AuthService.switchUser(loggedInUser._id.toString(), targetUserId);
            // Set switched user's refresh token as cookie
            res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, cookieOptions);
            return res.status(200).json({
                success: true,
                message: "Switched user successfully",
                data: { user, accessToken },
            });
        }
        catch (err) {
            const statusCode = err.statusCode || 400;
            return res.status(statusCode).json({
                success: false,
                message: err.errorMessage || err.message || "Failed to switch user",
            });
        }
    }
    /* =============================
            SWITCH BACK (RESTORE)
       ============================= */
    static async switchBack(req, res) {
        try {
            const impersonatorId = res.locals.impersonatorId;
            if (!impersonatorId) {
                return res.status(400).json({ success: false, message: "No impersonation session found" });
            }
            const { user, accessToken, refreshToken } = await auth_service_1.AuthService.switchBack(impersonatorId);
            // Restore original user's refresh token as cookie
            res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, cookieOptions);
            return res.status(200).json({
                success: true,
                message: "Switched back successfully",
                data: { user, accessToken },
            });
        }
        catch (err) {
            const statusCode = err.statusCode || 400;
            return res.status(statusCode).json({
                success: false,
                message: err.errorMessage || err.message || "Failed to switch back",
            });
        }
    }
}
exports.AuthController = AuthController;
