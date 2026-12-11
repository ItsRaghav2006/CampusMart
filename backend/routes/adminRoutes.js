const express = require("express");
const { getDashboardStats } = require("../controllers/adminController");
const protect = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");
const { validate } = require("../validation/schemas");

const router = express.Router();

router.get("/dashboard", protect, adminOnly, validate(), getDashboardStats);

module.exports = router;
