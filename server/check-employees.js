const mongoose = require("mongoose");
require("dotenv").config({ path: "c:/Users/ankus/Desktop/HRM/hrm2/server/.env" });

const dbUrl = "mongodb://localhost:27017/HRM2";
console.log("Connecting to:", dbUrl);

mongoose.connect(dbUrl)
  .then(async () => {
    console.log("Connected successfully");
    const db = mongoose.connection.db;
    
    const countAll = await db.collection("employees").countDocuments({});
    console.log("Total employees in database:", countAll);
    
    const countActive = await db.collection("employees").countDocuments({ isActive: true });
    console.log("Active employees (isActive: true):", countActive);
    
    const countAccepted = await db.collection("employees").countDocuments({ isOfferAccepted: true });
    console.log("Accepted employees (isOfferAccepted: true):", countAccepted);

    const countBoth = await db.collection("employees").countDocuments({ isActive: true, isOfferAccepted: true });
    console.log("Active & Accepted employees (both true):", countBoth);

    const samples = await db.collection("employees").find({}).limit(5).toArray();
    console.log("\nSample Employees:");
    samples.forEach(emp => {
      console.log(`- ${emp.firstName} ${emp.lastName} (${emp.employeeId}): isActive=${emp.isActive}, isOfferAccepted=${emp.isOfferAccepted}, company=${emp.company}`);
    });

    process.exit(0);
  })
  .catch(err => {
    console.error("Error:", err);
    process.exit(1);
  });
