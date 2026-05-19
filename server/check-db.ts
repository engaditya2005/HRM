import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config({ path: "C:/Users/ankus/Desktop/HRM/hrm2/server/.env" });

mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/hrm")
  .then(async () => {
    console.log("Connected to MongoDB");
    const db = mongoose.connection.db;
    if (!db) return;
    
    // Find employees
    const salman = await db.collection("employees").findOne({ employeeId: "EMP260002" });
    const tanvir = await db.collection("employees").findOne({ employeeId: "EMP260009" });
    
    console.log("\n=== EMPLOYEES ===");
    console.log("Salman Khan:", salman ? { _id: salman._id, name: `${salman.firstName} ${salman.lastName}`, workShift: salman.workShift } : "Not found");
    console.log("Tanvir NA:", tanvir ? { _id: tanvir._id, name: `${tanvir.firstName} ${tanvir.lastName}`, workShift: tanvir.workShift } : "Not found");

    // Find attendance records for today (19 May 2026)
    // Convert 19 May 2026 to start/end of day
    const startOfDay = new Date("2026-05-19T00:00:00.000Z");
    const endOfDay = new Date("2026-05-19T23:59:59.999Z");

    const salmanAtt = await db.collection("attendances").findOne({
      employeeCode: "EMP260002",
      date: { $gte: startOfDay, $lte: endOfDay }
    });
    const tanvirAtt = await db.collection("attendances").findOne({
      employeeCode: "EMP260009",
      date: { $gte: startOfDay, $lte: endOfDay }
    });

    console.log("\n=== ATTENDANCES (19 May 2026) ===");
    console.log("Salman Attendance:", JSON.stringify(salmanAtt, null, 2));
    console.log("Tanvir Attendance:", JSON.stringify(tanvirAtt, null, 2));

    // Find shifts
    console.log("\n=== SHIFTS ===");
    const shifts = await db.collection("shifts").find({ isDeleted: false }).toArray();
    shifts.forEach(s => {
      console.log(`Shift: ${s.name} | Type: ${s.type} | Start: ${s.startTime} | End: ${s.endTime}`);
    });
    
    process.exit(0);
  })
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
