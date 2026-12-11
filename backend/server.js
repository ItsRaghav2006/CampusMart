const mongoose = require("mongoose");
const connectDB = require("./config/db");
const path = require("node:path");
if (process.env.NODE_ENV !== "test") {
  require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true });
}
const { loadConfig } = require("./config/env");
const { createApp, logger } = require("./app");
const { requireAccountIndex } = require("./services/indexes");

async function start() {
  let config;
  try {
    config = loadConfig();
  } catch (error) {
    logger("error", "configuration_invalid", { reason: error.message });
    process.exitCode = 1;
    return;
  }
  try {
    await connectDB(config.MONGO_URI);
    const topology = await mongoose.connection.db.admin().command({ hello: 1 });
    if (!topology.setName && topology.msg !== "isdbgrid") {
      logger("error", "replica_set_required");
      throw new Error("Commerce requires transactions");
    }
    try {
      await requireAccountIndex();
    } catch {
      logger("error", "account_index_unavailable", { action: "Run the read-only db:indexes check" });
      throw new Error("Account index unavailable");
    }
    const app = createApp(config);
    const server = app.listen(config.PORT, config.HOST);
    const stopMail = require("./services/notifications").startWorker(config, app.locals.sendMail, logger);
    const stopIndex = require("./services/discovery").schedule(config, logger);
    const stopImages = require("./services/visualCatalogue").scheduleImages(config, logger);
    const io = require("./services/realtime").attachRealtime(server, config, logger);
    server.on("listening", () => logger("info", "server_listening", { port: config.PORT }));
    for (const signal of ["SIGINT", "SIGTERM"]) {
      process.once(signal, async () => {
        if (app.locals.draining) return;
        app.locals.draining = true;
        const stopped = new Promise(resolve => io.close(resolve));
        await Promise.all([stopped,stopMail(),stopIndex(),stopImages(),io.stopWorkers()]);
        await mongoose.disconnect();
      });
    }
    server.on("error", async () => {
      logger("error", "listen_failed");
      await mongoose.disconnect();
      process.exitCode = 1;
    });
  } catch {
    logger("error", "startup_failed");
    await mongoose.disconnect();
    process.exitCode = 1;
  }
}

start();
