const { loadConfig } = require("../config/env");
const { createMailer } = require("../services/mail");
const { template } = require("../services/notifications");

async function main() {
  const config = loadConfig();
  if (process.argv[2] !== "--send-authorized-test" || config.NODE_ENV !== "development" ||
      config.MAIL_MODE !== "smtp" || !config.MAIL_TEST_RECIPIENT) throw Error("Missing authorized development test configuration");
  await createMailer(config)({to:config.MAIL_TEST_RECIPIENT,...template("CampusMart delivery check",config.APP_ORIGIN,"Authorized SMTP delivery test.")});
  console.log("SMTP accepted the test message. Confirm arrival with the authorized recipient.");
}
main().catch(() => { console.error("SMTP smoke check failed. Review the private sender configuration."); process.exitCode = 1; });
