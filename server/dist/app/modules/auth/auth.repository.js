"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthRepository = void 0;
const user_model_1 = __importDefault(require("../user/user.model"));
class AuthRepository {
    findUserByEmail(email) {
        return user_model_1.default.findOne({ email: email.toLowerCase(), isDeleted: false });
    }
}
exports.AuthRepository = AuthRepository;
