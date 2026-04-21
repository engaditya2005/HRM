import { Types } from "mongoose";
import { UserRole } from "shared/constants/roles.constant";

export interface ILoginInput {
  email: string;
  password: string;
}

export interface IRegisterInput {
  name: string;
  email: string;
  password: string;
  phone?: string;
  role: UserRole;
  companyName?: string;
  company?: string;
  branch?: string;
}

export interface IRefreshTokenInput {
  refreshToken: string;
}

export interface IAuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
}

export interface IAuthResponse {
  user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
    roleLabel?: string;
    company?: string;
    branch?: string;
    permissions: string[];
    adminRole?: {
      id: string;
      name: string;
      permissions: string[];
    } | null;
  };
  tokens: IAuthTokens;
}

export interface ITokenPayload {
  userId: string;
  role: UserRole;
  tenantId?: string;
  branchId?: string;
}

export interface ISwitchUserInput {
  targetUserId: string;
}
