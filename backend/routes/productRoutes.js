const express = require("express");
const adminOnly = require("../middleware/adminMiddleware");
const { 
  addProduct, 
  getApprovedProducts, 
  updateApprovalStatus,
  getPendingProducts,
  deleteProduct,
  getSingleProduct,
  updateProduct,
  getAllProductsAdmin
} = require("../controllers/productController");
const protect = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();
router.post("/add", protect, upload.single("image"), addProduct);
router.get("/", getApprovedProducts);
router.put("/approve/:id", protect, adminOnly, updateApprovalStatus);
router.get("/pending", protect, adminOnly, getPendingProducts);
router.delete("/:id", protect, deleteProduct);
router.put("/:id", protect, upload.single("image"), updateProduct);
router.get("/:id", getSingleProduct);
router.put("/:id", protect, updateProduct);
router.get("/admin/all", protect, adminOnly, getAllProductsAdmin);
module.exports = router;