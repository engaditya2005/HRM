import mongoose from "mongoose";
import dotenv from "dotenv";
import Payroll from "../app/modules/payroll/payroll.model";
import Employee from "../app/modules/employee/employee.model";

dotenv.config();

async function run() {
  await mongoose.connect(process.env.DATABASE_URL || "mongodb://localhost:27017/hrm");
  console.log("DATABASE CONNECTED.");

  // 1. Fetch all payrolls
  const payrolls = await Payroll.find().lean();
  console.log(`Total payrolls found: ${payrolls.length}`);

  for (const p of payrolls) {
    const rawEmployeeId = p.employee;
    const populatedEmployee = await Employee.findById(rawEmployeeId).lean();
    console.log(`Payroll ID: ${p._id} | Month: ${p.month}/${p.year} | Raw Employee ID: ${rawEmployeeId}`);
    if (populatedEmployee) {
      console.log(`  -> Employee: ${populatedEmployee.firstName} ${populatedEmployee.lastName} | isDeleted: ${populatedEmployee.isDeleted} | isActive: ${populatedEmployee.isActive}`);
    } else {
      console.log(`  -> Employee NOT found in database!`);
    }
  }

  await mongoose.connection.close();
}

run().catch(console.error);
