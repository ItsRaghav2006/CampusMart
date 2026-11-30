const User = require("../models/User");
const { ApiError } = require("./errors");
const { readSession, isVerified } = require("../services/identity");

function authenticate(optional) {
  return async (req, res, next) => {
    if (optional && !req.headers.authorization) return next();
    const invalid = () => new ApiError(401, "UNAUTHENTICATED", "Sign in again");
    const match = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization ?? "");
    if (!match) throw invalid();
    let claims;
    try {
      claims = readSession(match[1], req.app.locals.config.JWT_SECRET);
    } catch {
      throw invalid();
    }
    if (!/^[a-f\d]{24}$/i.test(claims.sub ?? "") || !Number.isInteger(claims.version)) throw invalid();
    const user = await User.findById(claims.sub).select("+sessionVersion");
    if (!user || claims.version !== (user.sessionVersion ?? 0)) throw invalid();
    req.user = user;
    next();
  };
}

function verifiedCampus(req, res, next) {
  if (!isVerified(req.user, req.app.locals.config)) {
    return next(new ApiError(403, "EMAIL_UNVERIFIED", "Verify your campus email before continuing"));
  }
  next();
}

module.exports = authenticate(false);
module.exports.optional = authenticate(true);
module.exports.verifiedCampus = verifiedCampus;
module.exports.verifiedStudent = (req, res, next) => {
  if (req.user.role !== "student") return next(new ApiError(403, "FORBIDDEN", "Student access only"));
  verifiedCampus(req, res, next);
};
