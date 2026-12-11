const mongoose = require("mongoose");
const connectDB = require("../config/db");
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "../.env"), quiet: true });
const { loadConfig } = require("../config/env");
const { countEmailConflicts, commerceIndexConflicts, applyIndexes } = require("../services/indexes");

async function run() {
  try {
    const { MONGO_URI } = loadConfig();
    await connectDB(MONGO_URI);
    const conflicts = await countEmailConflicts();
    const commerce = await commerceIndexConflicts();
    console.log(JSON.stringify({ conflictingEmailGroups: conflicts, commerce }));
    if (conflicts || Object.values(commerce).some(Boolean)) {
      process.exitCode = 1;
    } else if (process.argv.includes("--apply")) {
      await applyIndexes();
      console.log("Indexes created. Account records were preserved.");
    }
  } catch {
    console.error("Index check failed. Check local configuration and database connectivity.");
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

run();
