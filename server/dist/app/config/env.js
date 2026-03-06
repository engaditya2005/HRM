"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PORT = exports.DATABASE_URL = exports.JWT_REFRESH_SECRET = exports.JWT_SECRET = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
exports.JWT_SECRET = process.env.JWT_SECRET || "supersecret";
exports.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "supersecretrefresh";
exports.DATABASE_URL = process.env.DATABASE_URL || "mongodb://localhost:27017/hrm";
exports.PORT = process.env.PORT || 5000;
