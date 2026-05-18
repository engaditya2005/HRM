const mongoose = require("mongoose");
const dotenv = require("dotenv");
dotenv.config();

const MONGO_URI = process.env.DATABASE_URL || "mongodb://vartika_123:vartika%40123@ac-g7mbnu9-shard-00-00.060ciib.mongodb.net:27017,ac-g7mbnu9-shard-00-01.060ciib.mongodb.net:27017,ac-g7mbnu9-shard-00-02.060ciib.mongodb.net:27017/hrm?ssl=true&replicaSet=atlas-ohn1wp-shard-0&authSource=admin&retryWrites=true&w=majority&appName=Cluster0";

async function debugPunches() {
  console.log("Connecting to:", MONGO_URI);
  await mongoose.connect(MONGO_URI);
  console.log("Connected to MongoDB.");

  const db = mongoose.connection.db;

  console.log("\n--- LATEST 10 INBOUND EVENTS ---");
  const inboundEvents = await db.collection("biometricinboundevents")
    .find({})
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray();
  
  for (const event of inboundEvents) {
    console.log(`[${event.createdAt ? event.createdAt.toISOString() : "N/A"}] EventType: ${event.eventType}, SN: ${event.deviceSN}, Table: ${event.table}, Status: ${event.status}`);
    if (event.rawBody) {
      console.log("  Raw Body:", JSON.stringify(event.rawBody));
    }
    if (event.note) {
      console.log("  Note:", event.note);
    }
  }

  console.log("\n--- LATEST 10 PUNCH LOGS ---");
  const punchLogs = await db.collection("biometricpunchlogs")
    .find({})
    .sort({ punchTime: -1 })
    .limit(10)
    .toArray();

  for (const log of punchLogs) {
    console.log(`[${log.punchTime ? log.punchTime.toISOString() : "N/A"}] EnrollNo: ${log.enrollNo}, SN: ${log.deviceSN}, State: ${log.punchState}, Processed: ${log.processed}, Status: ${log.processingStatus}, Error: ${log.processingError || "None"}`);
    console.log("  Raw Line:", JSON.stringify(log.rawLine));
  }

  console.log("\n--- LATEST 5 ATTENDANCE RECORDS ---");
  const attendances = await db.collection("attendances")
    .find({})
    .sort({ date: -1, updatedAt: -1 })
    .limit(5)
    .toArray();

  for (const att of attendances) {
    console.log(`[${att.date ? att.date.toISOString() : "N/A"}] EmpCode: ${att.employeeCode}, Name: ${att.employeeName}`);
    console.log(`  CheckIn: ${att.checkIn ? att.checkIn.toISOString() : "None"}, CheckOut: ${att.checkOut ? att.checkOut.toISOString() : "None"}`);
    console.log(`  Status: ${att.status}, TotalBreak: ${att.totalBreakUsed} mins`);
    console.log("  Punches:", JSON.stringify(att.punches));
    console.log("  Breaks:", JSON.stringify(att.breaks));
  }

  process.exit(0);
}

debugPunches().catch(err => {
  console.error("Error debugging:", err);
  process.exit(1);
});
