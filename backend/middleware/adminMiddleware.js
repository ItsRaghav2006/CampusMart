const { ApiError } = require("./errors");
const { verifiedCampus } = require("./authMiddleware");

const adminOnly = (req, res, next) => {
  if (req.user?.role !== "admin") return next(new ApiError(403, "FORBIDDEN", "Admin access only"));
  verifiedCampus(req, res, next);
};

module.exports = adminOnly;
