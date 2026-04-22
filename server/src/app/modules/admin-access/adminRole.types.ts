import { Document, Model, Types } from "mongoose";

export interface IAdminRoleDocument extends Document {
  _id: Types.ObjectId;
  name: string;
  description?: string;
  permissions: string[];
  company?: Types.ObjectId | null;
  branch?: Types.ObjectId | null;
  isActive: boolean;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface IAdminRoleModel extends Model<IAdminRoleDocument> {}

export interface IAdminRoleResponse {
  _id: string;
  name: string;
  description?: string;
  permissions: string[];
  company?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

