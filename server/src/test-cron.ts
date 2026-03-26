import mongoose from "mongoose";
import dotenv from "dotenv";
import Roster from "./app/modules/roster/roster.model";

dotenv.config();

async function checkData() {
  await mongoose.connect(process.env.DATABASE_URL || "mongodb://localhost:27017/hrm");

  console.log("Connected to DB");

  // Lets check rosters for recent days
  const recentRosters = await Roster.find()
    .sort({ createdAt: -1 })
    .limit(5);

  console.log("Recent Roster Dates in DB:");
  recentRosters.forEach(r => {
    console.log(`- Date: ${r.rosterDate.toISOString()}`);
  });

  console.log("---");

  // Calculate yesterday as the cron does
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  yesterday.setHours(0, 0, 0, 0);

  console.log("Cron exactly searches for:", yesterday.toISOString());

  const matchingRosters = await Roster.find({ rosterDate: yesterday });
  console.log(`Found ${matchingRosters.length} rosters for exactly this date.`);

  console.log("---");

  // Let's do a more robust search using $gte and $lte for yesterday
  const startOfDay = new Date(yesterday.getTime());
  const endOfDay = new Date(yesterday.getTime());
  endOfDay.setHours(23, 59, 59, 999);

  const rangeRosters = await Roster.find({
    rosterDate: { $gte: startOfDay, $lte: endOfDay }
  });
  console.log(`Found ${rangeRosters.length} rosters within range ${startOfDay.toISOString()} to ${endOfDay.toISOString()}`);

  if (rangeRosters.length > 0 && matchingRosters.length === 0) {
      console.log("Mismatch detected! Rosters exist but don't exactly match setHours(0,0,0,0) time.");
      rangeRosters.slice(0, 3).forEach(r => console.log("Stored as:", r.rosterDate.toISOString()));
  }

  process.exit(0);
}

checkData();
