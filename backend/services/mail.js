const nodemailer = require("nodemailer");
const { mkdir, writeFile } = require("node:fs/promises");
const { randomUUID } = require("node:crypto");
const path = require("node:path");

function createMailer(config) {
  if (config.MAIL_MODE === "disabled") return async () => { throw new Error("Email delivery disabled"); };
  if (config.MAIL_MODE === "local") {
    return async message => {
      await mkdir(config.MAIL_DIR, { recursive: true, mode: 0o700 });
      await writeFile(path.join(config.MAIL_DIR, randomUUID() + ".json"), JSON.stringify(message, null, 2), { flag: "wx", mode: 0o600 });
    };
  }
  const transport = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: config.SMTP_PORT === 465,
    requireTLS: config.SMTP_PORT !== 465,
    auth: config.SMTP_USER ? { user: config.SMTP_USER, pass: config.SMTP_PASSWORD } : undefined,
    disableFileAccess: true,
    disableUrlAccess: true,
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 10000
  });
  return ({ to, subject, text, html, messageId }) => {
    if (config.NODE_ENV !== "production" && to !== config.MAIL_TEST_RECIPIENT) throw new Error("Recipient outside test allowlist");
    return transport.sendMail({
    from: config.MAIL_FROM, to: { address: to, name: "" }, subject, text, html, messageId
    });
  };
}

module.exports = { createMailer };
