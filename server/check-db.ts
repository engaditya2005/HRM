import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config({ path: "C:/Users/ankus/Desktop/HRM/hrm2/server/.env" });

mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/hrm")
  .then(async () => {
    console.log("Connected to MongoDB");
    const db = mongoose.connection.db;
    if (!db) return;
    
    const attendances = await db.collection("attendances").find({}).limit(5).toArray();
    console.log("Found attendances:", attendances.length);
    if (attendances.length > 0) {
      console.log("Sample attendance date:", attendances[0].date);
      console.log("Sample attendance company:", attendances[0].company);
    }
    
    process.exit(0);
  })
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
