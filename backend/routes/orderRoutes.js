const express = require("express");
const adminOnly = require("../middleware/adminMiddleware");
const { 
  placeOrder, 
  getMyOrders, 
  getSellerOrders,
  simulatePayment,
  cancelOrder,
  getAllOrdersAdmin
} = require("../controllers/orderController");
const protect = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/:productId", protect, placeOrder);
router.get("/my-orders", protect, getMyOrders);
router.get("/seller-orders", protect, getSellerOrders);
router.put("/pay/:orderId", protect, simulatePayment);
// router.put("/complete/:orderId", protect, completeOrder);
router.put("/cancel/:orderId", protect, cancelOrder);
router.get("/admin/all", protect, adminOnly, getAllOrdersAdmin);
console.log(cancelOrder);
module.exports = router;