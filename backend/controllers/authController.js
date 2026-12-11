const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");
const { ApiError } = require("../middleware/errors");
const { withImage, removeManaged } = require("../services/images");
const identity = require("../services/identity");

exports.registerUser = async (req, res) => {
  const { name, email, password, campus } = req.body;
  const { config } = req.app.locals;
  if (await User.exists({ email }).collation({ locale: "en", strength: 2 })) {
    throw new ApiError(409, "CONFLICT", "Registration could not be completed. Try signing in or resetting your password.");
  }
  const user = await User.create({ name, email, campus, password: await identity.hashPassword(password) });
  await identity.sendIdentityLink(user, "verification", req);
  res.status(201).json({ message: "Account created. Check your email for a verification link.", user: identity.publicUser(user, config) });
};

exports.loginUser = async (req, res) => {
  const { email, password } = req.body;
  const { config } = req.app.locals;
  const user = await identity.findByEmail(email, true);
  if (!(await identity.comparePassword(password, user?.password))) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }
  res.json({ message: "Login successful", token: identity.issueSession(user, config.JWT_SECRET), user: identity.publicUser(user, config) });
};

exports.getUserProfile = (req, res) => res.json(identity.publicUser(req.user, req.app.locals.config));

exports.removeProfileImage = async (req, res) => {
  const previous = req.user.profile_image;
  if (previous) {
    const result = await User.updateOne({_id:req.user._id, profile_image:previous}, {$set:{profile_image:""}});
    if (!result.matchedCount) throw new ApiError(409,"PROFILE_CHANGED","Refresh your profile and try again.");
    await removeManaged(req,previous);
  }
  res.sendStatus(204);
};

exports.updateUserProfile = async (req, res) => {
  const { name, phone, password, currentPassword } = req.body;
  const user = await User.findById(req.user._id).select("+password");
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "Sign in again");
  const fields = { ...(name !== undefined && { name }), ...(phone !== undefined && { phone }) };
  if (password) {
    if (!(await identity.comparePassword(currentPassword, user.password))) {
      throw new ApiError(400, "INVALID_CURRENT_PASSWORD", "Current password is incorrect");
    }
    fields.password = await identity.hashPassword(password);
  }
  const updated = await withImage(req, user.profile_image, async image => {
    if (image) fields.profile_image = image;
    if (Object.keys(fields).length === 0) return user;
    const record = await User.findOneAndUpdate(
      { _id: user._id, ...(password && { password: user.password }), ...(image && { profile_image: user.profile_image || { $in: ["", null] } }) },
      { $set: fields, ...(password && { $inc: { sessionVersion: 1 }, $unset: { resetHash: "", resetExpiresAt: "" } }) },
      { returnDocument: "after", runValidators: true }
    );
    if (!record) throw new ApiError(409, "PROFILE_CHANGED", "Profile changed. Refresh and try again.");
    return record;
  });
  res.json({ message: "Profile updated successfully", user: identity.publicUser(updated, req.app.locals.config), signInRequired: Boolean(password) });
};

function requestLink(purpose) {
  return async (req, res) => {
    const user = await identity.findByEmail(req.body.email);
    if (user && (purpose === "reset" || !user.emailVerifiedAt)) await identity.sendIdentityLink(user, purpose, req);
    res.status(202).json({ message: "If the account is eligible, a link will be sent." });
  };
}

exports.resendVerification = requestLink("verification");
exports.requestPasswordReset = requestLink("reset");

exports.verifyEmail = async (req, res) => {
  await identity.consumeToken("verification", req.body.token, { $set: { emailVerifiedAt: new Date() } });
  res.json({ message: "Email verified" });
};

exports.resetPassword = async (req, res) => {
  await identity.consumeToken("reset", req.body.token, {
    $set: { password: await identity.hashPassword(req.body.password) }, $inc: { sessionVersion: 1 }
  });
  res.json({ message: "Password reset. Sign in with your new password." });
};

exports.getAllUsers = async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 });
  res.json(users.map(user => identity.publicUser(user, req.app.locals.config)));
};

exports.deleteUser = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, "NOT_FOUND", "User not found");
  if (user.id === req.user.id) throw new ApiError(400, "SELF_DELETE", "You cannot delete yourself");
  if (user.role === "admin") throw new ApiError(403, "ADMIN_PROTECTED", "Administrator accounts cannot be deleted here");
  if (await Product.exists({ seller: user._id }) || await Order.exists({ buyer: user._id })) {
    throw new ApiError(409, "USER_IN_USE", "User has listings or orders");
  }
  if (!(await User.deleteOne({ _id: user._id, role: "student" })).deletedCount) {
    throw new ApiError(409, "PROFILE_CHANGED", "User changed. Refresh and try again.");
  }
  await removeManaged(req, user.profile_image);
  res.json({ message: "User deleted successfully" });
};

exports.makeAdmin = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, "NOT_FOUND", "User not found");
  if (!identity.isVerified(user, req.app.locals.config)) {
    throw new ApiError(409, "EMAIL_UNVERIFIED", "The user must verify their email first");
  }
  await User.updateOne({ _id: user._id }, { $set: { role: "admin" } }, { runValidators: true });
  res.json({ message: "User promoted to admin" });
};
