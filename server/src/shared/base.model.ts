import { Schema, SchemaOptions, Types, Document, Model } from "mongoose";

export interface ITenantDocument extends Document {
  company: Types.ObjectId;
  branch?: Types.ObjectId;
  isActive: boolean;
  isDeleted: boolean;
  deletedAt?: Date;
  deletedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export const baseTenantSchemaFields = {
  company: {
    type: Schema.Types.ObjectId,
    ref: "Tenant",
    required: true,
    index: true,
    immutable: true,
  },
  branch: {
    type: Schema.Types.ObjectId,
    ref: "Branch",
    index: true,
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true,
  },
  isDeleted: {
    type: Boolean,
    default: false,
    index: true,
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
} as const;

export const baseTenantSchemaOptions: SchemaOptions = {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform(
      _doc,
      ret: { _id: unknown; __v?: number } & Record<string, unknown>
    ) {
      const { __v, ...rest } = ret;
      return {
        ...rest,
        id: ret._id,
      };
    },
  },
  toObject: {
    virtuals: true,
  },
};

export function applySoftDeleteMiddleware<
  TDoc extends { isDeleted?: boolean } = ITenantDocument,
  TModel extends Model<TDoc> = Model<TDoc>
>(schema: Schema<TDoc, TModel>): void {
  const queryHooks = [
    "find",
    "findOne",
    "findOneAndUpdate",
    "countDocuments",
    "estimatedDocumentCount",
  ] as const;

  for (const hook of queryHooks) {
    schema.pre(hook, function () {
      const filter = this.getFilter();
      if (filter.isDeleted === undefined) {
        this.where({ isDeleted: false });
      }
    });
  }
}