"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.baseTenantSchemaOptions = exports.baseTenantSchemaFields = void 0;
exports.applySoftDeleteMiddleware = applySoftDeleteMiddleware;
const mongoose_1 = require("mongoose");
exports.baseTenantSchemaFields = {
    company: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Tenant",
        required: true,
        index: true,
        immutable: true,
    },
    branch: {
        type: mongoose_1.Schema.Types.ObjectId,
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
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
        default: null,
    },
};
exports.baseTenantSchemaOptions = {
    timestamps: true,
    toJSON: {
        virtuals: true,
        transform(_doc, ret) {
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
function applySoftDeleteMiddleware(schema) {
    const queryHooks = [
        "find",
        "findOne",
        "findOneAndUpdate",
        "countDocuments",
        "estimatedDocumentCount",
    ];
    for (const hook of queryHooks) {
        schema.pre(hook, function () {
            const filter = this.getFilter();
            if (filter.isDeleted === undefined) {
                this.where({ isDeleted: false });
            }
        });
    }
}
