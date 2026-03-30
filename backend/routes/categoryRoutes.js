const express = require("express");
const { getCategories, createCategory, deleteCategory } = require("../controllers/categoryController");
const protect = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");

const router = express.Router();

router.get("/", getCategories);
router.post("/", protect, adminOnly, createCategory);
router.delete("/:id", protect, deleteCategory);

module.exports = router;