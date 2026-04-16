"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.withTransaction = withTransaction;
const mongoose_1 = __importDefault(require("mongoose"));
const logger_util_1 = require("../utils/logger.util");
async function withTransaction(operation, maxRetries = 3) {
    var _a;
    let attempt = 0;
    while (attempt < maxRetries) {
        const session = await mongoose_1.default.startSession();
        try {
            session.startTransaction({
                readConcern: { level: "snapshot" },
                writeConcern: { w: "majority" },
                readPreference: "primary",
            });
            const result = await operation(session);
            await session.commitTransaction();
            return result;
        }
        catch (err) {
            await session.abortTransaction();
            if (((_a = err.hasErrorLabel) === null || _a === void 0 ? void 0 : _a.call(err, "TransientTransactionError")) &&
                attempt < maxRetries - 1) {
                attempt++;
                logger_util_1.logger.warn({ attempt, maxRetries, errorCode: err.code }, "Retrying transaction due to transient error");
                continue;
            }
            throw err;
        }
        finally {
            await session.endSession();
        }
    }
    throw new Error("Transaction failed after maximum retries");
}
