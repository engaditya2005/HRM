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
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importStar(require("mongoose"));
const rosterSchema = new mongoose_1.Schema({
    company: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Company",
        required: [true, "Company is required"],
    },
    branch: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Branch",
    },
    employee: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Employee",
        required: [true, "Employee is required"],
    },
    shift: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "Shift",
    },
    rosterDate: {
        type: Date,
        required: [true, "Roster date is required"],
    },
    status: {
        type: String,
        enum: ["Scheduled", "Week-Off", "On-Leave", "Holiday"],
        default: "Scheduled",
    },
    notes: {
        type: String,
        trim: true,
        maxlength: 300,
    },
    isPublished: {
        type: Boolean,
        default: false,
    },
    isDeleted: {
        type: Boolean,
        default: false,
    },
    createdBy: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: "User",
        required: true,
    },
}, {
    timestamps: true,
});
rosterSchema.index({ employee: 1, rosterDate: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });
rosterSchema.index({ company: 1, rosterDate: 1 });
rosterSchema.index({ shift: 1 });
const Roster = mongoose_1.default.model("Roster", rosterSchema);
exports.default = Roster;
