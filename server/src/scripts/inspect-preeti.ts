import mongoose from "mongoose";
import dotenv from "dotenv";
import Employee from "../app/modules/employee/employee.model";
import Attendance from "../app/modules/attendence/attendance.model";
import Leave from "../app/modules/leave/leave.model";
import Payroll from "../app/modules/payroll/payroll.model";

dotenv.config({ path: "./.env" });

async function run() {
  const dbUrl = (process.env.DATABASE_URL || "mongodb://127.0.0.1:27017/HRM2").trim();
  await mongoose.connect(dbUrl);

  // Find all employees with employeeId EMP260001 or name containing Preeti
  const emps = await Employee.find({
    $or: [
      { employeeId: "EMP260001" },
      { firstName: /preeti/i }
    ]
  }).lean();

  console.log("=== MATCHING EMPLOYEES ===");
  for (const emp of emps) {
    console.log(`\n--- ${emp.firstName} ${emp.lastName} (${emp.employeeId}) DB_ID: ${emp._id} ---`);

    // July 2026 payroll
    const payroll = await Payroll.findOne({ employee: emp._id, month: 7, year: 2026 }).lean();
    if (payroll) {
      console.log(`PAYROLL => lop: ${(payroll as any).lop}, otherDeductions: ${(payroll as any).otherDeductions}, netSalary: ${(payroll as any).netSalary}`);
    } else {
      console.log("PAYROLL => No payroll found for July 2026");
    }

    // July 2026 attendance
    const atts = await Attendance.find({
      employee: emp._id,
      date: { $gte: new Date("2026-07-01"), $lte: new Date("2026-07-31") }
    }).lean();
    const absent = atts.filter((a: any) => a.status === "Absent").length;
    const hLwop = atts.filter((a: any) => a.status === "H-LWOP").length;
    const onLeave = atts.filter((a: any) => a.status === "On-Leave").length;
    console.log(`ATTENDANCE => Total: ${atts.length}, Absent: ${absent}, H-LWOP: ${hLwop}, On-Leave: ${onLeave}`);
    atts.forEach((a: any) => {
      if (["Absent","H-LWOP","On-Leave"].includes(a.status)) {
        console.log(`  → ${new Date(a.date).toDateString()}: ${a.status}`);
      }
    });

    // Approved LWP leaves
    const leaves = await Leave.find({ employee: emp._id, status: "Approved", isLWP: true }).lean();
    console.log(`LWP LEAVES => Count: ${leaves.length}`);
    leaves.forEach((l: any) => {
      console.log(`  → Start: ${new Date(l.startDate).toDateString()}, lwpDays: ${l.lwpDays}`);
    });
  }

  await mongoose.connection.close();
}

run().catch(console.error);
