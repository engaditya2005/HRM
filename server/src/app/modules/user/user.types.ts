import { Types, Document, Model } from "mongoose";
import { UserRole } from "shared/constants/roles.constant";


export interface IUserDocument extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  password: string;
  phone?: string;
  avatar?: string;

  role: UserRole;
  company?: Types.ObjectId;
  branch?: Types.ObjectId;
  employee?: Types.ObjectId;
  adminRole?: Types.ObjectId | {
    _id: Types.ObjectId;
    name: string;
    permissions: string[];
    isActive?: boolean;
  } | null;

  permissions: string[];
  accessibleDepartments: Types.ObjectId[];
  allDepartmentsAccess: boolean;

  refreshTokenHash?: string;
  passwordChangedAt?: Date;
  failedLoginAttempts: number;
  lockUntil?: Date;
  lastLoginAt?: Date;
  lastLoginIp?: string;

  isActive: boolean;
  isDeleted: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;

  createdAt: Date;
  updatedAt: Date;

  comparePassword(candidatePassword: string): Promise<boolean>;
  isLocked(): boolean;
  incrementLoginAttempts(): Promise<void>;
  resetLoginAttempts(): Promise<void>;
  isTenantMember(tenantId: Types.ObjectId): boolean;
}

export interface IUserModel extends Model<IUserDocument> {
  findByEmailForAuth(email: string): Promise<IUserDocument | null>;
  findByTenant(
    tenantId: Types.ObjectId,
    filter?: Partial<Pick<IUserDocument, "role" | "branch" | "isActive">>
  ): Promise<IUserDocument[]>;
}

export interface IUserResponse {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  role: UserRole;
  company?: string;
  branch?: string;
  employee?: string;
  permissions: string[];
  isActive: boolean;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ICreateUserInput {
  name: string;
  email: string;
  password: string;
  phone?: string;
  role: UserRole;
  company?: string;
  branch?: string;
  permissions?: string[];
  accessibleDepartments?: string[];
  allDepartmentsAccess?: boolean;
}

export interface IUpdateUserInput {
  name?: string;
  phone?: string;
  role?: UserRole;
  branch?: string;
  permissions?: string[];
  accessibleDepartments?: string[];
  allDepartmentsAccess?: boolean;
  isActive?: boolean;
}
