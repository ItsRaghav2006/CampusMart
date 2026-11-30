const mongoose = require("mongoose");
const connectDB = require("../config/db");
const path = require("node:path");
require("dotenv").config({ path: path.join(__dirname, "../.env"), quiet: true });
const { loadConfig } = require("../config/env");
const seedCategories = require("../utils/seedCategories");

async function run() {
  try {
    const config = loadConfig();
    const uri = new URL(config.MONGO_URI);
    if (config.NODE_ENV !== "development" || !["127.0.0.1", "localhost"].includes(uri.hostname) ||
      !/^\/campusmart_[a-z0-9_]+$/i.test(uri.pathname)) {
      throw new Error("Seeding is limited to a local campusmart_* development database");
    }
    await connectDB(config.MONGO_URI);
    await seedCategories();
    console.log("Default categories are ready.");
  } catch {
    console.error("Seeding failed. Check local development configuration.");
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

run();
