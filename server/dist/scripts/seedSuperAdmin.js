"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const dotenv_1 = __importDefault(require("dotenv"));
const user_model_1 = __importDefault(require("../app/modules/user/user.model"));
//Load environment variables
dotenv_1.default.config();
//Use DATABASE_URL from .env
const MONGO_URI = process.env.DATABASE_URL;
/* ============================= */
/*    SUPER ADMIN CREDENTIALS    */
/* ============================= */
//Change these values to create your own Super Admin
const SUPER_ADMIN_DATA = {
    name: "Super Admin",
    email: "superadmin@gmail.com",
    password: "admin123",
    phone: "7632867948",
};
const createSuperAdmin = async () => {
    try {
        if (!MONGO_URI) {
            throw new Error("DATABASE_URL not found in .env file");
        }
        console.log("Connecting to MongoDB...");
        await mongoose_1.default.connect(MONGO_URI);
        console.log("MongoDB connected successfully!");
        // Check if super admin already exists
        const existing = await user_model_1.default.findOne({ role: "SUPER_ADMIN" });
        if (existing) {
            console.log("\nSuper Admin already exists!");
            console.log("Email:", existing.email);
            console.log("\nIf you want to create a new one, delete the existing Super Admin first.");
            process.exit(0);
        }
        // Hash password
        const hashedPassword = await bcryptjs_1.default.hash(SUPER_ADMIN_DATA.password, 10);
        // Create super admin
        const superAdmin = new user_model_1.default({
            name: SUPER_ADMIN_DATA.name,
            email: SUPER_ADMIN_DATA.email.toLowerCase(),
            password: hashedPassword,
            phone: SUPER_ADMIN_DATA.phone,
            role: "SUPER_ADMIN",
            isActive: true,
            isDeleted: false,
            permissions: ["ALL"],
        });
        await superAdmin.save();
        console.log("\n================================");
        console.log("   SUPER ADMIN CREATED SUCCESSFULLY!");
        console.log("================================\n");
        console.log("Email:    ", SUPER_ADMIN_DATA.email);
        console.log("Password: ", SUPER_ADMIN_DATA.password);
        console.log("Name:     ", SUPER_ADMIN_DATA.name);
        console.log("\nPlease change the password after first login!");
        console.log("================================\n");
        process.exit(0);
    }
    catch (err) {
        console.error("\nError creating Super Admin:", err.message);
        process.exit(1);
    }
};
createSuperAdmin();
