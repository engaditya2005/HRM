import mongoose, { Schema, Types } from "mongoose";
import bcrypt from "bcryptjs";
import { USER_ROLES } from "shared/constants/roles.constant";
import { IUserDocument, IUserModel } from "./user.types";

const SALT_ROUNDS = 12;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_DURATION_MS = 30 * 60 * 1000;

const userSchema = new Schema<IUserDocument, IUserModel>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
      // minlength: 6,
      minlength: [8, "Password must be at least 8 characters"],
      select: false,
    },
    phone: {
      type: String,
    },
    role: {
      type: String,
      enum: Object.values(USER_ROLES),
      required: true,
    },
    company: {
      type: Schema.Types.ObjectId,
      ref: "Tenant",
      required: function (this: IUserDocument) {
        return this.role !== USER_ROLES.SUPER_ADMIN;
      },
    },
    branch: {
      type: Schema.Types.ObjectId,
      ref: "Branch",
    },
    employee: {
      type: Schema.Types.ObjectId,
      ref: "Employee",
    },
    permissions: {
      type: [String],
      default: [],
    },
    adminRole: {
      type: Schema.Types.ObjectId,
      ref: "AdminRole",
      default: null,
    },
    accessibleDepartments: [
      {
        type: Schema.Types.ObjectId,
        ref: "Department",
      },
    ],
    allDepartmentsAccess: {
      type: Boolean,
      default: true,
    },

    refreshTokenHash: {
      type: String,
      select: false,
    },
    passwordChangedAt: {
      type: Date,
    },
    failedLoginAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
    lockUntil: {
      type: Date,
      select: false,
    },
    lastLoginAt: {
      type: Date,
    },
    lastLoginIp: {
      type: String,
      select: false,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        const {
          password: _password,
          refreshTokenHash: _refreshTokenHash,
          failedLoginAttempts: _failedLoginAttempts,
          lockUntil: _lockUntil,
          lastLoginIp: _lastLoginIp,
          __v: _version,
          ...sanitized
        } = ret as Record<string, unknown> & { _id?: unknown };

        const { _id } = ret as { _id?: unknown };
        return {
          ...sanitized,
          id: _id,
        };
      },
    },
  }
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ company: 1, isActive: 1, isDeleted: 1 });
userSchema.index({ company: 1, branch: 1, role: 1 });
userSchema.index({ employee: 1 }, { unique: true, sparse: true });
userSchema.index({ lockUntil: 1 }, { sparse: true });

userSchema.pre("save", async function (this: IUserDocument): Promise<void> {
  if (!this.isModified("password")) return;

  const salt = await bcrypt.genSalt(SALT_ROUNDS);
  this.password = await bcrypt.hash(this.password, salt);
  this.passwordChangedAt = new Date();
});

userSchema.methods.comparePassword = async function (
  candidatePassword: string
): Promise<boolean> {
  if (!this.password) {
    throw new Error(
      "Password field not loaded. Use .select('+password') in the query."
    );
  }
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.isLocked = function (): boolean {
  return !!(this.lockUntil && this.lockUntil > new Date());
};

userSchema.methods.incrementLoginAttempts = async function (
  this: IUserDocument
): Promise<void> {
  // If lock expired, reset counter to 1 and clear lock.
  if (this.lockUntil && this.lockUntil <= new Date()) {
    await this.updateOne({
      $set: { failedLoginAttempts: 1 },
      $unset: { lockUntil: 1 },
    }).exec();
    return;
  }

  const updates: Record<string, unknown> = {
    $inc: { failedLoginAttempts: 1 },
  };

  if (this.failedLoginAttempts + 1 >= MAX_LOGIN_ATTEMPTS) {
    updates.$set = {
      lockUntil: new Date(Date.now() + LOCK_DURATION_MS),
    };
  }

  await this.updateOne(updates).exec();
};

userSchema.methods.resetLoginAttempts = async function (
  this: IUserDocument
): Promise<void> {
  await this.updateOne({
    $set: { failedLoginAttempts: 0 },
    $unset: { lockUntil: 1 },
  }).exec();
};

userSchema.methods.isTenantMember = function (
  tenantId: Types.ObjectId
): boolean {
  if (!this.company) return false;
  return this.company.equals(tenantId);
};

userSchema.statics.findByEmailForAuth = function (
  email: string
): Promise<IUserDocument | null> {
  return this.findOne({ email, isActive: true, isDeleted: false })
    .select("+password +failedLoginAttempts +lockUntil +refreshTokenHash")
    .populate("adminRole", "name permissions isActive")
    .exec();
};

userSchema.statics.findByTenant = function (
  tenantId: Types.ObjectId,
  filter: Partial<Pick<IUserDocument, "role" | "branch" | "isActive">> = {}
): Promise<IUserDocument[]> {
  return this.find({
    company: tenantId,
    isDeleted: false,
    ...filter,
  }).exec();
};

const User = (mongoose.models.User as IUserModel) || mongoose.model<IUserDocument, IUserModel>("User", userSchema);
export default User;
