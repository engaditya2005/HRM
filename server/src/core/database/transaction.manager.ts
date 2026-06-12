import mongoose, { ClientSession } from "mongoose";
import { logger } from "../utils/logger.util";

export async function withTransaction<T>(
  operation: (session?: ClientSession) => Promise<T>,
  maxRetries: number = 3
): Promise<T> {
  let attempt = 0;

  while (attempt < maxRetries) {
    let session: ClientSession | undefined;
    try {
      session = await mongoose.startSession();
      session.startTransaction({
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" },
        readPreference: "primary",
      });

      const result = await operation(session);

      await session.commitTransaction();
      return result;
    } catch (err: any) {
      if (session) {
        try {
          await session.abortTransaction();
        } catch (_) {}
      }

      if (
        err.message?.includes("replica set") ||
        err.message?.includes("Transaction numbers")
      ) {
        logger.info("Standalone MongoDB detected. Running operation without transaction.");
        return operation();
      }

      if (
        err.hasErrorLabel?.("TransientTransactionError") &&
        attempt < maxRetries - 1
      ) {
        attempt++;
        logger.warn(
          { attempt, maxRetries, errorCode: err.code },
          "Retrying transaction due to transient error"
        );
        continue;
      }

      throw err;
    } finally {
      if (session) {
        await session.endSession();
      }
    }
  }

  throw new Error("Transaction failed after maximum retries");
}