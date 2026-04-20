"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importStar(require("mongoose"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const roles_constant_1 = require("shared/constants/roles.constant");
const SALT_ROUNDS = 12;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_DURATION_MS = 30 * 60 * 1000;
const userSchema = new mongoose_1.Schema({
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
        minlength: 6,
        select: false,
    },
    phone: {
        type: String,
    },
    role: {
        type: String,
        enum: Object.values(roles_constant_1.USER_ROLES),
        required: true,
    },
    company: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Tenant",
        required: function () {
            return this.role !== roles_constant_1.USER_ROLES.SUPER_ADMIN;
        },
    },
    branch: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Branch",
    },
    employee: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Employee",
    },
    permissions: {
        type: [String],
        default: [],
    },
    adminRole: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "AdminRole",
        default: null,
    },
    accessibleDepartments: [
        {
            type: mongoose_1.Schema.Types.ObjectId,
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
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
        default: null,
    },
}, {
    timestamps: true,
    toJSON: {
        virtuals: true,
        transform(_doc, ret) {
            const { password: _password, refreshTokenHash: _refreshTokenHash, failedLoginAttempts: _failedLoginAttempts, lockUntil: _lockUntil, lastLoginIp: _lastLoginIp, __v: _version, ...sanitized } = ret;
            const { _id } = ret;
            return {
                ...sanitized,
                id: _id,
            };
        },
    },
});
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ company: 1, isActive: 1, isDeleted: 1 });
userSchema.index({ company: 1, branch: 1, role: 1 });
userSchema.index({ employee: 1 }, { unique: true, sparse: true });
userSchema.index({ lockUntil: 1 }, { sparse: true });
userSchema.pre("save", async function () {
    if (!this.isModified("password"))
        return;
    const salt = await bcryptjs_1.default.genSalt(SALT_ROUNDS);
    this.password = await bcryptjs_1.default.hash(this.password, salt);
    this.passwordChangedAt = new Date();
});
userSchema.methods.comparePassword = async function (candidatePassword) {
    if (!this.password) {
        throw new Error("Password field not loaded. Use .select('+password') in the query.");
    }
    return bcryptjs_1.default.compare(candidatePassword, this.password);
};
userSchema.methods.isLocked = function () {
    return !!(this.lockUntil && this.lockUntil > new Date());
};
userSchema.methods.incrementLoginAttempts = async function () {
    // If lock expired, reset counter to 1 and clear lock.
    if (this.lockUntil && this.lockUntil <= new Date()) {
        await this.updateOne({
            $set: { failedLoginAttempts: 1 },
            $unset: { lockUntil: 1 },
        }).exec();
        return;
    }
    const updates = {
        $inc: { failedLoginAttempts: 1 },
    };
    if (this.failedLoginAttempts + 1 >= MAX_LOGIN_ATTEMPTS) {
        updates.$set = {
            lockUntil: new Date(Date.now() + LOCK_DURATION_MS),
        };
    }
    await this.updateOne(updates).exec();
};
userSchema.methods.resetLoginAttempts = async function () {
    await this.updateOne({
        $set: { failedLoginAttempts: 0 },
        $unset: { lockUntil: 1 },
    }).exec();
};
userSchema.methods.isTenantMember = function (tenantId) {
    if (!this.company)
        return false;
    return this.company.equals(tenantId);
};
userSchema.statics.findByEmailForAuth = function (email) {
    return this.findOne({ email, isActive: true, isDeleted: false })
        .select("+password +failedLoginAttempts +lockUntil +refreshTokenHash")
        .populate("adminRole", "name permissions isActive")
        .exec();
};
userSchema.statics.findByTenant = function (tenantId, filter = {}) {
    return this.find({
        company: tenantId,
        isDeleted: false,
        ...filter,
    }).exec();
};
const User = mongoose_1.default.model("User", userSchema);
exports.default = User;
