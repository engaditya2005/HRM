const mongoose = require("mongoose");

// Live MongoDB Atlas URL
const MONGO_URI = "mongodb://vartika_123:vartika%40123@ac-g7mbnu9-shard-00-00.060ciib.mongodb.net:27017,ac-g7mbnu9-shard-00-01.060ciib.mongodb.net:27017,ac-g7mbnu9-shard-00-02.060ciib.mongodb.net:27017/hrm?ssl=true&replicaSet=atlas-ohn1wp-shard-0&authSource=admin&retryWrites=true&w=majority&appName=Cluster0";

async function dropOldIndex() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log("✅ Connected to LIVE MongoDB Atlas");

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
      await collection.dropIndex("company_1_code_1");
      console.log("\n✅ Old index 'company_1_code_1' dropped successfully on LIVE!");
    } catch (err) {
      if (err.code === 27) {
        console.log("\n⚠️  Index 'company_1_code_1' not found (already dropped)");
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

    console.log("\n🎉 Done! Now restart your LIVE server and the new index will be created automatically.");
  } catch (err) {
    console.error("❌ Connection error:", err.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

dropOldIndex();
