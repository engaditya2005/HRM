import { Request, Response } from "express";
import { AuthService } from "./auth.service";
import { ApiResponse } from "core/utils/api-response.util";
import { asyncHandler } from "core/middleware/async-handler.middleware";

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  login = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.authService.login(
      req.body,
      req.ip || "unknown"
    );

    res.cookie("refreshToken", result.tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/api/auth/refresh",
    });

    return ApiResponse.ok(res, result, "Login successful");
  });

  refresh = asyncHandler(async (req: Request, res: Response) => {
    const refreshToken =
      req.body.refreshToken || req.cookies?.refreshToken;

    const tokens = await this.authService.refreshTokens(refreshToken);

    res.cookie("refreshToken", tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/api/auth/refresh",
    });

    return ApiResponse.ok(res, tokens, "Tokens refreshed");
  });

  logout = asyncHandler(async (req: Request, res: Response) => {
    await this.authService.logout(req.user!._id.toString());

    res.clearCookie("refreshToken", { path: "/api/auth/refresh" });

    return ApiResponse.ok(res, null, "Logged out successfully");
  });

  switchUser = asyncHandler(async (req: Request, res: Response) => {
    const result = await this.authService.switchUser(
      req.tenantContext,
      req.body.targetUserId
    );
    return ApiResponse.ok(res, result, "Switched to user successfully");
  });

  me = asyncHandler(async (req: Request, res: Response) => {
    return ApiResponse.ok(res, {
      id: req.user!._id.toString(),
      name: req.user!.name,
      email: req.user!.email,
      role: req.user!.role,
      company: req.user!.company?.toString(),
      branch: req.user!.branch?.toString(),
      permissions: req.user!.permissions || [],
    });
  });
}