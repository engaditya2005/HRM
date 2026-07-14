import mongoose from "mongoose";
import dotenv from "dotenv";
import UserModel from "../app/modules/user/user.model";
import EmployeeModel from "../app/modules/employee/employee.model";

dotenv.config();

const MONGO_URI = process.env.DATABASE_URL;

const checkDuplicates = async () => {
  try {
    if (!MONGO_URI) {
      throw new Error("DATABASE_URL not found in .env file");
    }

    console.log("Connecting to MongoDB...");
    await mongoose.connect(MONGO_URI);
    console.log("MongoDB connected successfully!\n");

    const targetId = "EMP260002";
    console.log(`Searching for all employees with employeeId: ${targetId}...`);

    const employees = await EmployeeModel.find({ employeeId: targetId });
    console.log(`Found ${employees.length} employee records with ID: ${targetId}\n`);

    for (let i = 0; i < employees.length; i++) {
      const emp = employees[i];
      console.log(`Employee ${i + 1}:`);
      console.log(`- Name: ${emp.firstName} ${emp.lastName}`);
      console.log(`- Email: ${emp.email}`);
      console.log(`- Company: ${emp.company}`);
      console.log(`- User Reference: ${emp.user}`);
      console.log(`- Is Deleted: ${emp.isDeleted}`);
      
      if (emp.user) {
        const usr = await UserModel.findById(emp.user);
        if (usr) {
          console.log(`- Linked User Email: ${usr.email}`);
          console.log(`- Linked User Role: ${usr.role}`);
          console.log(`- Linked User Active: ${usr.isActive}`);
        } else {
          console.log(`- Linked User: NOT FOUND IN USER COLLECTION`);
        }
      }
      console.log("-----------------------------------");
    }

    process.exit(0);
  } catch (err: any) {
    console.error("\nError executing script:", err.message);
    process.exit(1);
  }
};

checkDuplicates();
