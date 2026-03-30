const express = require("express");
// const { registerUser, loginUser } = require("../controllers/authController");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");
const adminOnly = require("../middleware/adminMiddleware");

const {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
  getAllUsers,
  deleteUser,
  makeAdmin
} = require("../controllers/authController");

router.post("/register", registerUser);
router.post("/login", loginUser);

router.get("/profile", protect, getUserProfile);
router.put("/profile", protect, upload.single("profile_image"), updateUserProfile);
router.delete("/admin/user/:id", protect, adminOnly, deleteUser);
router.put("/admin/make-admin/:id", protect, adminOnly, makeAdmin);


router.get("/admin/users", protect, adminOnly, getAllUsers);
module.exports = router;