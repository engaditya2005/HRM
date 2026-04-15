"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const dotenv_1 = __importDefault(require("dotenv"));
const user_model_1 = __importDefault(require("../app/modules/user/user.model"));
dotenv_1.default.config();
const MONGO_URI = process.env.DATABASE_URL;
/* ============================= */
/*    NEW SUPER ADMIN DATA       */
/* ============================= */
const SUPER_ADMIN_DATA = {
    name: "Super Admin",
    email: "superadmin@gmail.com",
    password: "Fligo@#1992", // Plain password - Model will hash it automatically
    phone: "7632867948",
};
const resetSuperAdmin = async () => {
    try {
        if (!MONGO_URI) {
            throw new Error("DATABASE_URL not found in .env file");
        }
        console.log("Connecting to MongoDB...");
        await mongoose_1.default.connect(MONGO_URI);
        console.log("MongoDB connected successfully!\n");
        // Delete ALL existing super admins
        const deleted = await user_model_1.default.deleteMany({ role: "SUPER_ADMIN" });
        console.log(`Deleted ${deleted.deletedCount} existing Super Admin(s)`);
        // Create new super admin - Password will be hashed by model's pre-save hook
        const superAdmin = new user_model_1.default({
            name: SUPER_ADMIN_DATA.name,
            email: SUPER_ADMIN_DATA.email.toLowerCase(),
            password: SUPER_ADMIN_DATA.password, // Plain password - NOT hashed here
            phone: SUPER_ADMIN_DATA.phone,
            role: "SUPER_ADMIN",
            isActive: true,
            isDeleted: false,
            permissions: ["ALL"],
        });
        await superAdmin.save();
        console.log("\n================================");
        console.log("   SUPER ADMIN RESET SUCCESSFUL!");
        console.log("================================\n");
        console.log("Email:    ", SUPER_ADMIN_DATA.email);
        console.log("Password: ", SUPER_ADMIN_DATA.password);
        console.log("Name:     ", SUPER_ADMIN_DATA.name);
        console.log("\n================================\n");
        process.exit(0);
    }
    catch (err) {
        console.error("\nError:", err.message);
        process.exit(1);
    }
};
resetSuperAdmin();
