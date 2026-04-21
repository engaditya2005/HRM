import User from "./user.model";
import { Types } from "mongoose";
import bcrypt from "bcryptjs";
import { IPaginatedResult } from "shared/interfaces/pagination.interface";
import { OffsetPaginationInput, toOffsetPagination } from "core/utils/pagination.util";
import { IUserDocument } from "./user.types";

export type IUserListQuery = OffsetPaginationInput;
const SALT_ROUNDS = 12;

export class UserService {
  static async findById(
    userId: string | Types.ObjectId
  ): Promise<IUserDocument | null> {
    return User.findOne({
      _id: new Types.ObjectId(userId.toString()),
      isActive: true,
      isDeleted: false,
    }).exec();
  }

  static async findByEmail(email: string): Promise<IUserDocument | null> {
    return User.findOne({
      email: email.toLowerCase().trim(),
      isActive: true,
      isDeleted: false,
    }).exec();
  }

  static async findByCompany(
    companyId: string | Types.ObjectId,
    filter: Partial<Pick<IUserDocument, "role" | "branch" | "isActive">> = {}
  ): Promise<IUserDocument[]> {
    return User.find({
      company: new Types.ObjectId(companyId.toString()),
      isDeleted: false,
      ...filter,
    }).exec();
  }

  static async createUser(data: Partial<IUserDocument>): Promise<IUserDocument> {
    const user = new User(data);
    return user.save();
  }

  static async listUsers(
    filter: Record<string, unknown> = {},
    query: IUserListQuery = {}
  ): Promise<IPaginatedResult<IUserDocument>> {
    const { page, limit, skip } = toOffsetPagination(query);

    const mongoFilter = { ...(filter as Record<string, unknown>), isDeleted: false };

    const [users, total] = await Promise.all([
      User.find(mongoFilter)
        .select("-password -__v")
        .populate("company", "name code")
        .populate("branch", "name code")
        .populate("employee", "firstName lastName email phone employeeId employmentType department designation joiningDate")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .exec(),
      User.countDocuments(mongoFilter).exec(),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: users,
      pagination: {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  static async updateUser(
    userId: string | Types.ObjectId,
    data: Partial<IUserDocument>
  ): Promise<IUserDocument | null> {
    const updateData: Partial<IUserDocument> = { ...data };

    if (typeof updateData.password === "string" && updateData.password.trim().length > 0) {
      const salt = await bcrypt.genSalt(SALT_ROUNDS);
      updateData.password = await bcrypt.hash(updateData.password, salt) as IUserDocument["password"];
      updateData.passwordChangedAt = new Date() as IUserDocument["passwordChangedAt"];
    }

    return User.findByIdAndUpdate(userId, { $set: updateData }, { new: true }).exec();
  }

  static async softDeleteUser(
    userId: string | Types.ObjectId,
    deletedBy: Types.ObjectId
  ): Promise<IUserDocument | null> {
    return User.findByIdAndUpdate(
      userId,
      {
        $set: {
          isDeleted: true,
          isActive: false,
          deletedAt: new Date(),
          deletedBy,
        },
      },
      { new: true }
    ).exec();
  }

  static async countUsers(filter: Record<string, unknown> = {}): Promise<number> {
    const mongoFilter = { ...(filter as Record<string, unknown>), isDeleted: false };
    return User.countDocuments(mongoFilter).exec();
  }
}