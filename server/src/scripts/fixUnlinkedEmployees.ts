import mongoose from "mongoose";
import dotenv from "dotenv";
import UserModel from "../app/modules/user/user.model";
import EmployeeModel from "../app/modules/employee/employee.model";

dotenv.config();

const MONGO_URI = process.env.DATABASE_URL;

const fixUnlinkedEmployees = async () => {
  try {
    if (!MONGO_URI) {
      throw new Error("DATABASE_URL not found in .env file");
    }

    console.log("Connecting to MongoDB...");
    await mongoose.connect(MONGO_URI);
    console.log("MongoDB connected successfully!\n");

    // Fetch all active, non-deleted employees
    const employees = await EmployeeModel.find({ isDeleted: false });
    console.log(`Found ${employees.length} active employees in database.`);

    let fixedCount = 0;
    let createdCount = 0;
    let alreadyCorrect = 0;

    for (const employee of employees) {
      const empId = employee.employeeId;
      const email = employee.email.toLowerCase().trim();

      // Find user by employee's linked field or by email
      let user = null;
      if (employee.user) {
        user = await UserModel.findById(employee.user);
      }

      if (!user) {
        // Try finding by email
        user = await UserModel.findOne({ email, isDeleted: false });
      }

      if (user) {
        // User exists, but need to ensure bi-directional link and correct role
        let updated = false;

        if (!employee.user || String(employee.user) !== String(user._id)) {
          await EmployeeModel.updateOne({ _id: employee._id }, { $set: { user: user._id } });
          updated = true;
        }

        if (!user.employee || String(user.employee) !== String(employee._id)) {
          user.employee = employee._id;
          updated = true;
        }

        if (user.role !== "EMPLOYEE") {
          user.role = "EMPLOYEE" as any;
          updated = true;
        }

        if (updated) {
          await user.save();
          console.log(`[LINKED] Linked existing user for ${employee.firstName} ${employee.lastName} (${empId})`);
          fixedCount++;
        } else {
          alreadyCorrect++;
        }
      } else {
        // User does not exist, need to create one
        console.log(`[CREATING USER] No user found for ${employee.firstName} ${employee.lastName} (${empId}). Creating now...`);

        const defaultPassword = "Password@123"; // A strong but easy default password

        const newUser = new UserModel({
          name: `${employee.firstName} ${employee.lastName}`.trim(),
          email: email,
          password: defaultPassword,
          phone: employee.phone,
          role: "EMPLOYEE",
          company: employee.company,
          branch: employee.branch,
          employee: employee._id,
          isActive: true,
          isDeleted: false,
        });

        await newUser.save();

        await EmployeeModel.updateOne({ _id: employee._id }, { $set: { user: newUser._id } });

        console.log(`[CREATED] Created and linked user for ${employee.firstName} ${employee.lastName} (${empId}) with password: ${defaultPassword}`);
        createdCount++;
      }
    }

    console.log("\n=================================");
    console.log("   SYNC / FIX RUN COMPLETED!");
    console.log("=================================");
    console.log(`Already Correct:   ${alreadyCorrect}`);
    console.log(`Fixed / Relinked:  ${fixedCount}`);
    console.log(`Created & Linked:  ${createdCount}`);
    console.log("=================================\n");

    process.exit(0);
  } catch (err: any) {
    console.error("\nError executing script:", err.message);
    process.exit(1);
  }
};

fixUnlinkedEmployees();
