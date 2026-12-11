const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { randomBytes, createHash } = require("node:crypto");
const User = require("../models/User");
const { ApiError } = require("../middleware/errors");

const purposes = {
  verification: { route: "verify-email", subject: "Verify your CampusMart email", ttl: 24 * 60 * 60_000 },
  reset: { route: "reset-password", subject: "Reset your CampusMart password", ttl: 30 * 60_000 }
};
const jwtOptions = { issuer: "campusmart", audience: "campusmart-web" };
const hashToken = token => createHash("sha256").update(token).digest("hex");
const hashPassword = value => bcrypt.hash(value, 12);
const bcryptFormat = /^\$2[aby]\$(?:0[4-9]|1[0-4])\$[./A-Za-z0-9]{53}$/;
const dummyHash = bcrypt.hashSync(randomBytes(32).toString("hex"), 12);
const comparePassword = async (value, hash) => {
  const usable = typeof hash === "string" && bcryptFormat.test(hash);
  const matches = await bcrypt.compare(value, usable ? hash : dummyHash);
  return usable && matches;
};
const isVerified = user => Boolean(user.emailVerifiedAt);

async function findByEmail(email, credentials = false) {
  // Never guess which account owns an ambiguous legacy address.
  const query = User.find({ email }).collation({ locale: "en", strength: 2 }).limit(2);
  if (credentials) query.select("+password +sessionVersion");
  const matches = await query;
  return matches.length === 1 ? matches[0] : null;
}

function publicUser(user, config) {
  return {
    _id: user._id, name: user.name, email: user.email, role: user.role,
    profile_image: user.profile_image, phone: user.phone, campus: user.campus || "",
    emailVerified: isVerified(user, config)
  };
}

function issueSession(user, secret) {
  return jwt.sign({ version: user.sessionVersion ?? 0 }, secret, {
    ...jwtOptions, subject: user.id, algorithm: "HS256", expiresIn: "8h"
  });
}

function readSession(token, secret) {
  return jwt.verify(token, secret, { ...jwtOptions, algorithms: ["HS256"] });
}

async function sendIdentityLink(user, purpose, req) {
  const now = Date.now();
  const raw = randomBytes(32).toString("hex");
  const hashed = hashToken(raw);
  const { config, sendMail, log } = req.app.locals;
  const { route, subject, ttl } = purposes[purpose];
  const sent = purpose + "SentAt";
  const hash = purpose + "Hash";
  const expiry = purpose + "ExpiresAt";
  const result = await User.updateOne({
    _id: user._id,
    ...(purpose === "verification" ? { emailVerifiedAt: null } : {}),
    $or: [{ [sent]: { $exists: false } }, { [sent]: { $lte: new Date(now - 60_000) } }]
  }, { $set: { [hash]: hashed, [expiry]: new Date(now + ttl), [sent]: new Date(now) } });
  if (!result.modifiedCount) return;
  const link = new URL("/" + route, config.APP_ORIGIN);
  link.hash = new URLSearchParams({ token: raw }).toString();
  try {
    await sendMail({ to:user.email, ...require("./notifications").template(subject, link.href, purpose === "verification" ? "Confirm ownership of this inbox. Campus affiliation is self-reported." : "Use this personal password reset link before it expires.") });
  } catch {
    log("warn", "identity_mail_failed", { requestId: req.id, purpose });
    await User.updateOne({ _id: user._id, [hash]: hashed }, { $unset: { [hash]: "", [expiry]: "" } });
  }
}

async function consumeToken(purpose, token, changes) {
  const hash = purpose + "Hash";
  const expiry = purpose + "ExpiresAt";
  const result = await User.findOneAndUpdate({
    [hash]: hashToken(token), [expiry]: { $gt: new Date() },
    ...(purpose === "verification" ? { emailVerifiedAt: null } : {})
  }, { ...changes, $unset: { [hash]: "", [expiry]: "" } }, { returnDocument: "after", runValidators: true });
  if (!result) throw new ApiError(400, "INVALID_TOKEN", "This link is invalid or expired");
  return result;
}

module.exports = { hashPassword, comparePassword, isVerified, findByEmail, publicUser, issueSession, readSession, sendIdentityLink, consumeToken };
