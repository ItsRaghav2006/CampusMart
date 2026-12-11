const { createMailer } = require("../services/mail");
const { loadConfig } = require("../config/env");

// Legacy callers share the configured transport and its development recipient restriction.
module.exports = async function sendEmail(to, subject, html) {
  return createMailer(loadConfig())({to, subject, html, text:subject});
};
