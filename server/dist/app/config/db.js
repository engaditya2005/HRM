"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectDB = void 0;
const mongoose_1 = __importDefault(require("mongoose"));
const index_1 = require("./index");
const connectDB = async () => {
    try {
        await mongoose_1.default.connect(index_1.config.database_url);
        console.log("MongoDB Connected Successfully");
    }
    catch (error) {
        console.error("Database Connection Failed:", error);
        process.exit(1);
    }
};
exports.connectDB = connectDB;
