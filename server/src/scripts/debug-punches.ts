import mongoose from "mongoose";
import dotenv from "dotenv";
import Employee from "../app/modules/employee/employee.model";
import BiometricPunchLog from "../app/modules/biometric/biometric.model";
import Attendance from "../app/modules/attendence/attendance.model";

dotenv.config();

async function run() {
  await mongoose.connect(process.env.DATABASE_URL || "mongodb://localhost:27017/hrm");
  console.log("Database connected successfully.");

  // 1. Find employees
  const emp1 = await Employee.findOne({ employeeId: { $regex: /260001/ } }).lean();
  const emp6 = await Employee.findOne({ employeeId: { $regex: /260006/ } }).lean();

  console.log("Employee 260001:", emp1 ? `${emp1.firstName} ${emp1.lastName} (_id: ${emp1._id}, employeeId: ${emp1.employeeId}, biometricId: ${emp1.biometricId})` : "Not found");
  console.log("Employee 260006:", emp6 ? `${emp6.firstName} ${emp6.lastName} (_id: ${emp6._id}, employeeId: ${emp6.employeeId}, biometricId: ${emp6.biometricId})` : "Not found");

  // Query from May 18, 2026, to today
  const startRange = new Date("2026-05-18T00:00:00.000Z");
  const endRange = new Date(); // today

  // 2. Fetch raw punch logs
  const punchLogs = await BiometricPunchLog.find({
    punchTime: { $gte: startRange, $lte: endRange }
  }).sort({ punchTime: 1 }).lean();

  console.log(`\n--- Raw Punch Logs from May 18, 2026 to Today (Found: ${punchLogs.length}) ---`);
  punchLogs.forEach((log) => {
    console.log(`Time: ${log.punchTime.toISOString()} | EnrollNo: ${log.enrollNo} | State: ${log.punchState} | Processed: ${log.processed} | Status: ${log.processingStatus} | Error: ${log.processingError}`);
  });

  // 3. Fetch attendance records
  const attendances = await Attendance.find({
    date: { $gte: startRange, $lte: endRange }
  }).populate("employee", "firstName lastName employeeId").lean();

  console.log(`\n--- Attendance Records from May 18, 2026 to Today (Found: ${attendances.length}) ---`);
  attendances.forEach((att) => {
    const emp = att.employee as any;
    console.log(`Date: ${att.date ? att.date.toISOString().slice(0, 10) : "-"} | Employee: ${emp?.firstName} ${emp?.lastName} (${emp?.employeeId})`);
    console.log(`  Check-In: ${att.checkIn ? att.checkIn.toISOString() : "-"}`);
    console.log(`  Check-Out: ${att.checkOut ? att.checkOut.toISOString() : "-"}`);
    console.log(`  Status: ${att.status} | Total Hours: ${att.totalHours}`);
    console.log(`  Punches:`, JSON.stringify(att.punches));
    console.log(`  Breaks:`, JSON.stringify(att.breaks));
    console.log(`  Notes: ${att.notes}`);
  });

  await mongoose.connection.close();
  console.log("\nDatabase connection closed.");
}

run().catch(console.error);
