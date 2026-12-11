const mongoose = require("mongoose");
const path = require("node:path");
require("dotenv").config({path:path.join(__dirname,"../.env"),quiet:true});
async function run(){
  const config=require("../config/env").loadConfig();
  if(!config.DISCOVERY_URL || !/^mongodb:\/\/(127\.0\.0\.1|localhost):\d+\//.test(config.MONGO_URI)) throw new Error("Configure a loopback development database and discovery service");
  await require("../config/db")(config.MONGO_URI);
  require("../models/Category");
  const result=await require("../services/discovery").sync(config);
  console.log("Catalogue synchronized. Embedded listings:",result.embedded);
}
run().catch(()=>{console.error("Discovery rebuild failed. Check the local database, model and service configuration.");process.exitCode=1;}).finally(()=>mongoose.disconnect());
