"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const dotenv_1 = __importDefault(require("dotenv"));
const app_1 = __importDefault(require("./app"));
const attendance_cron_1 = require("./app/jobs/attendance.cron");
const migration_runner_1 = require("./core/database/migration.runner");
dotenv_1.default.config();
async function main() {
    try {
        // MongoDB connect
        const dbUrl = process.env.DATABASE_URL || "mongodb://localhost:27017/hrm";
        await mongoose_1.default.connect(dbUrl);
        console.log("MongoDB Connected Successfully");
        await (0, migration_runner_1.runMigrations)();
        console.log("Database migrations completed");
        // Start Cron Jobs
        (0, attendance_cron_1.startAttendanceCron)();
        // Start Express server
        const PORT = process.env.PORT || 5000;
        app_1.default.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    }
    catch (err) {
        console.error("Server or DB connection error:", err);
        process.exit(1); // exit if DB connection fails
    }
}
main();
// Optional: handle uncaught exceptions and unhandled rejections
process
    .on("uncaughtException", (error) => {
    console.log("Uncaught Exception, shutting down ...");
    console.log(error);
    process.exit(1);
})
    .on("unhandledRejection", (error) => {
    console.log("Unhandled Rejection, shutting down ...");
    console.log(error);
    process.exit(1);
});
