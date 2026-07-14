import jwt, { type SignOptions } from "jsonwebtoken";
import crypto from "crypto";
import { Types } from "mongoose";
import { env } from "core/config/env.config";   
import User from "../user/user.model";
import Employee from "../employee/employee.model";
import { IUserDocument } from "../user/user.types";
import {
  ILoginInput,
  IAuthResponse,
  IAuthTokens,
  ITokenPayload,
} from "./auth.types";
import { CacheService } from "core/cache/cache.service";
import { CacheKeys } from "core/cache/cache.keys";
import { UnauthorizedError } from "core/errors/unauthorized.error";
import { ConflictError } from "core/errors/conflict.error";
import { ForbiddenError } from "core/errors/forbidden.error";
import { NotFoundError } from "core/errors/not-found.error";
import { withTransaction } from "core/database/transaction.manager";
import { logger } from "core/utils/logger.util";
import { USER_ROLES, UserRole, isHigherRole, normalizeUserRole } from "shared/constants/roles.constant";
import { ITenantContext } from "shared/interfaces/tenant-context.interface";

function mergePermissions(user: IUserDocument): string[] {
  const rolePermissions = Array.isArray((user as any).adminRole?.permissions)
    ? ((user as any).adminRole.permissions as string[])
    : null;
  const directPermissions = Array.isArray(user.permissions)
    ? (user.permissions as string[])
    : [];

  // Custom admin roles should only inherit the template permissions that were selected for the role.
  if (rolePermissions) {
    return [...new Set(rolePermissions)];
  }

  return [...new Set(directPermissions)];
}

export class AuthService {
  constructor(private readonly cache: CacheService) {}

  async login(input: ILoginInput, ip: string): Promise<IAuthResponse> {
    let user = null;
    const identifier = input.email ? input.email.trim() : "";
    let passwordAlreadyValidated = false;

    if (identifier.includes("@")) {
      user = await User.findByEmailForAuth(identifier.toLowerCase());
    } else {
      const employees = await Employee.find({
        employeeId: identifier.toUpperCase(),
        isDeleted: false,
      });

      for (const employee of employees) {
        if (employee.user) {
          const candidate = await User.findById(employee.user)
            .select("+password +failedLoginAttempts +lockUntil +refreshTokenHash")
            .populate("adminRole", "name permissions isActive")
            .exec();
          
          if (candidate && !candidate.isLocked()) {
            const isPasswordValid = await candidate.comparePassword(input.password);
            if (isPasswordValid) {
              user = candidate;
              passwordAlreadyValidated = true;
              break;
            }
          }
        }
      }
    }

    if (!user) {
      throw new UnauthorizedError("Invalid email, employee ID or password");
    }

    if (user.isLocked()) {
      throw new ForbiddenError(
        "Account is temporarily locked due to too many failed login attempts. Please try again later."
      );
    }

    if (!passwordAlreadyValidated) {
      const isPasswordValid = await user.comparePassword(input.password);

      if (!isPasswordValid) {
        await user.incrementLoginAttempts();
        throw new UnauthorizedError("Invalid email or password");
      }
    }

    if (user.failedLoginAttempts > 0) {
      await user.resetLoginAttempts();
    }

    const tokens = this.generateTokens(user);

    const refreshHash = this.hashToken(tokens.refreshToken);
    await User.findByIdAndUpdate(user._id, {
      refreshTokenHash: refreshHash,
      lastLoginAt: new Date(),
      lastLoginIp: ip,
    });

    const tenantKey = user.company?.toString() || "global";
    await this.cache.del(
      CacheKeys.user.byId(tenantKey, user._id.toString())
    );

    logger.info(
      {
        userId: user._id.toString(),
        role: user.role,
        ip,
      },
      "User logged in"
    );

    return this.buildAuthResponse(user, tokens);
  }

  async refreshTokens(refreshToken: string): Promise<IAuthTokens> {
    let payload: ITokenPayload;
    try {
      payload = jwt.verify(
        refreshToken,
        env.JWT_REFRESH_SECRET
      ) as ITokenPayload;
    } catch {
      throw new UnauthorizedError("Invalid or expired refresh token");
    }

    const user = await User.findById(payload.userId)
      .select("+refreshTokenHash")
      .populate("adminRole", "name permissions isActive")
      .exec();

    if (!user || !user.isActive || user.isDeleted) {
      throw new UnauthorizedError("User not found or deactivated");
    }

    const incomingHash = this.hashToken(refreshToken);
    if (user.refreshTokenHash !== incomingHash) {
      logger.warn(
        { userId: user._id.toString() },
        "Refresh token mismatch — possible token theft"
      );
      await User.findByIdAndUpdate(user._id, {
        $unset: { refreshTokenHash: 1 },
      });
      throw new UnauthorizedError("Refresh token has been revoked");
    }

    const newTokens = this.generateTokens(user);
    const newRefreshHash = this.hashToken(newTokens.refreshToken);

    await User.findByIdAndUpdate(user._id, {
      refreshTokenHash: newRefreshHash,
    });

    return newTokens;
  }

  async logout(userId: string): Promise<void> {
    const user = await User.findByIdAndUpdate(
      userId,
      { $unset: { refreshTokenHash: 1 } },
      { new: false }
    )
      .select("company")
      .lean()
      .exec();

    if (user) {
      const tenantKey = user.company?.toString() || "global";
      await this.cache.del(CacheKeys.user.byId(tenantKey, userId));
    }

    logger.info({ userId }, "User logged out");
  }

  async switchUser(
    ctx: ITenantContext,
    targetUserId: string
  ): Promise<IAuthResponse> {
    if (
      ctx.role !== USER_ROLES.SUPER_ADMIN &&
      ctx.role !== USER_ROLES.ADMIN
    ) {
      throw new ForbiddenError("Only admins can switch users");
    }

    const targetUser = await User.findById(targetUserId)
      .select("+permissions")
      .populate("adminRole", "name permissions isActive")
      .exec();

    if (!targetUser || !targetUser.isActive || targetUser.isDeleted) {
      throw new NotFoundError("Target user not found");
    }

    if (
      ctx.role === USER_ROLES.ADMIN &&
      ctx.tenantId &&
      !targetUser.isTenantMember(ctx.tenantId)
    ) {
      throw new ForbiddenError(
        "Cannot impersonate users outside your company"
      );
    }

    const targetRole = this.resolveUserRole(
      targetUser.role,
      "Target user has an invalid role"
    );

    if (isHigherRole(targetRole, ctx.role)) {
      throw new ForbiddenError(
        "Cannot impersonate a user with higher privileges"
      );
    }

    const tokenPayload: ITokenPayload = {
      userId: targetUser._id.toString(),
      role: targetRole,
      tenantId: targetUser.company?.toString(),
      branchId: targetUser.branch?.toString(),
    };

    const accessToken = jwt.sign(tokenPayload, env.JWT_SECRET, {
      expiresIn: "2h",
    });

    const tokens: IAuthTokens = {
      accessToken,
      refreshToken: "",
      expiresIn: "2h",
    };

    logger.warn(
      {
        impersonator: ctx.userId.toString(),
        target: targetUserId,
        targetRole,
      },
      "User impersonation started"
    );

    return this.buildAuthResponse(targetUser, tokens);
  }

  private generateTokens(user: IUserDocument): IAuthTokens {
    const normalizedRole = this.resolveUserRole(
      user.role,
      "User role is invalid for token generation"
    );

    const payload: ITokenPayload = {
      userId: user._id.toString(),
      role: normalizedRole,
      tenantId: user.company?.toString(),
      branchId: user.branch?.toString(),
    };

    const accessToken = jwt.sign(payload, env.JWT_SECRET, {
      expiresIn: env.JWT_ACCESS_EXPIRY as SignOptions["expiresIn"],
    });

    const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, {
      expiresIn: env.JWT_REFRESH_EXPIRY as SignOptions["expiresIn"],
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: env.JWT_ACCESS_EXPIRY,
    };
  }

  private hashToken(token: string): string {
    return crypto.createHash("sha256").update(token).digest("hex");
  }

  private buildAuthResponse(
    user: IUserDocument,
    tokens: IAuthTokens
  ): IAuthResponse {
    const normalizedRole = this.resolveUserRole(
      user.role,
      "User role is invalid in auth response"
    );

    return {
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: normalizedRole,
        roleLabel: (user as any).adminRole?.name,
        company: user.company?.toString(),
        branch: user.branch?.toString(),
        permissions: mergePermissions(user),
        adminRole: (user as any).adminRole
          ? {
              id: (user as any).adminRole._id?.toString?.() || (user as any).adminRole.id,
              name: (user as any).adminRole.name,
              permissions: Array.isArray((user as any).adminRole.permissions)
                ? (user as any).adminRole.permissions
                : [],
            }
          : null,
      },
      tokens,
    };
  }

  private resolveUserRole(role: string, errorMessage: string): UserRole {
    const normalizedRole = normalizeUserRole(role);

    if (!normalizedRole) {
      throw new ConflictError(errorMessage);
    }

    return normalizedRole;
  }
}
