const router = require("express").Router();
const adminOnly = require("../middleware/adminMiddleware");
const controller = require("../controllers/orderController");
const protect = require("../middleware/authMiddleware");
const { validate, params } = require("../validation/schemas");
const { ApiError } = require("../middleware/errors");

router.post("/:productId", protect, protect.verifiedStudent, validate({ params: params("productId") }), controller.placeOrder);
router.get("/my-orders", protect, validate(), controller.getMyOrders);
router.get("/seller-orders", protect, validate(), controller.getSellerOrders);
router.put("/pay/:orderId", protect, validate({ params: params("orderId") }), () => {
  throw new ApiError(403, "PAYMENT_DISABLED", "Payment confirmation is unavailable");
});
router.put("/cancel/:orderId", protect, validate({ params: params("orderId") }), controller.cancelOrder);
router.get("/admin/all", protect, adminOnly, validate(), controller.getAllOrdersAdmin);
module.exports = router;
