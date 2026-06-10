const mongoose = require("mongoose");

const MONGO_URI = "mongodb://localhost:27017/HRM2";

async function dropOldIndex() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log("✅ Connected to MongoDB");

    const db = mongoose.connection.db;
    const collection = db.collection("leavetypes");

    // Show current indexes
    const indexes = await collection.indexes();
    console.log("\n📋 Current indexes on leavetypes:");
    indexes.forEach((idx) => {
      console.log(`   - ${idx.name}: ${JSON.stringify(idx.key)}`);
    });

    // Try to drop the old index
    try {
      await collection.dropIndex("company_1_branch_1_code_1");
      console.log("\n✅ Old index 'company_1_branch_1_code_1' dropped successfully!");
    } catch (err) {
      if (err.code === 27) {
        console.log("\n⚠️  Index 'company_1_branch_1_code_1' not found (already dropped)");
      } else {
        console.error("\n❌ Error dropping index:", err.message);
      }
    }

    // Show indexes after drop
    const indexesAfter = await collection.indexes();
    console.log("\n📋 Indexes after cleanup:");
    indexesAfter.forEach((idx) => {
      console.log(`   - ${idx.name}: ${JSON.stringify(idx.key)}`);
    });

    console.log("\n🎉 Done! Now restart your server and the new index will be created automatically.");
  } catch (err) {
    console.error("❌ Connection error:", err.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

dropOldIndex();
