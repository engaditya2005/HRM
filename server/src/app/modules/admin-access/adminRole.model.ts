import mongoose, { Schema } from "mongoose";
import { IAdminRoleDocument, IAdminRoleModel } from "./adminRole.types";

const adminRoleSchema = new Schema<IAdminRoleDocument, IAdminRoleModel>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    permissions: {
      type: [String],
      default: [],
    },
    company: {
      type: Schema.Types.ObjectId,
      ref: "Tenant",
      default: null,
    },
    branch: {
      type: Schema.Types.ObjectId,
      ref: "Branch",
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        const { __v: _version, ...sanitized } = ret as Record<string, unknown> & { _id?: unknown };
        const { _id } = ret as { _id?: unknown };
        return {
          ...sanitized,
          id: _id,
        };
      },
    },
  }
);

adminRoleSchema.index(
  { company: 1, branch: 1, name: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
);

const AdminRole = mongoose.model<IAdminRoleDocument, IAdminRoleModel>("AdminRole", adminRoleSchema);

export default AdminRole;

