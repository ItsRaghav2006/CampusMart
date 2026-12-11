const express = require("express");
const { getCategories, createCategory, deleteCategory } = require("../controllers/categoryController");
const protect = require("../middleware/authMiddleware");
const adminOnly = require("../middleware/adminMiddleware");
const { validate, params, schemas } = require("../validation/schemas");

const router = express.Router();

router.get("/", validate(), getCategories);
router.post("/", protect, adminOnly, validate({ body: schemas.category }), createCategory);
router.delete("/:id", protect, adminOnly, validate({ params: params() }), deleteCategory);

module.exports = router;
