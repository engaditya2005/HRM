const mongoose = require("mongoose");
const dotenv = require("dotenv");

dotenv.config({ path: "./.env" });

const Employee = require("./src/app/modules/employee/employee.model").default;
const Attendance = require("./src/app/modules/attendance/attendance.model").default;
const Leave = require("./src/app/modules/leave/leave.model").default;
const Payroll = require("./src/app/modules/payroll/payroll.model").default;

async function run() {
  const dbUrl = process.env.DATABASE_URL || "mongodb://127.0.0.1:27017/hrm";
  await mongoose.connect(dbUrl);
  console.log("Connected to MongoDB");

  const emp = await Employee.findOne({ employeeId: "EMP260001" }).lean();
  if (!emp) {
    console.log("Employee EMP260001 not found");
    await mongoose.connection.close();
    return;
  }
  console.log("=== EMPLOYEE ===");
  console.log(`Name: ${emp.firstName} ${emp.lastName}`);
  console.log(`Basic: ${emp.basicSalary}, Salary Record:`, JSON.stringify(emp.salary, null, 2));

  const start = new Date(2026, 6, 1);
  const end = new Date(2026, 6, 31, 23, 59, 59);

  const atts = await Attendance.find({
    employee: emp._id,
    date: { $gte: start, $lte: end }
  }).lean();
  console.log(`\n=== ATTENDANCES (Count: ${atts.length}) ===`);
  atts.forEach((a) => {
    console.log(`Date: ${new Date(a.date).toDateString()}, Status: ${a.status}`);
  });

  const leaves = await Leave.find({
    employee: emp._id,
    status: "Approved"
  }).lean();
  console.log(`\n=== APPROVED LEAVES (Count: ${leaves.length}) ===`);
  leaves.forEach((l) => {
    console.log(`Start: ${new Date(l.startDate).toDateString()}, End: ${new Date(l.endDate).toDateString()}, isLWP: ${l.isLWP}, lwpDays: ${l.lwpDays}`);
  });

  const payrolls = await Payroll.find({
    employee: emp._id,
    month: 7,
    year: 2026
  }).lean();
  console.log(`\n=== PAYROLLS (Count: ${payrolls.length}) ===`);
  console.log(JSON.stringify(payrolls, null, 2));

  await mongoose.connection.close();
}

run().catch(console.error);
