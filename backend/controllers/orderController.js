const Order = require("../models/Order");
const Product = require("../models/Product");
const { ApiError } = require("../middleware/errors");

exports.placeOrder = async (req, res) => {
  const product = await Product.findById(req.params.productId).populate("seller", "name email");
  if (!product) throw new ApiError(404, "NOT_FOUND", "Product not found");
  if (product.approval_status !== "Approved" || !product.seller) {
    throw new ApiError(409, "LISTING_UNAVAILABLE", "Product not available for purchase");
  }
  if (product.seller._id.equals(req.user._id)) throw new ApiError(400, "SELF_ORDER", "You cannot buy your own product");
  const existing = await Order.exists({
    buyer: req.user._id, product: product._id, order_status: { $in: ["Placed", "Completed"] }
  });
  if (existing) throw new ApiError(409, "ORDER_EXISTS", "You have already ordered this product");

  // Phase 2 will make these writes atomic and introduce explicit reservation state.
  const order = await Order.create({ buyer: req.user._id, product: product._id, price: product.price });
  product.approval_status = "Sold";
  await product.save();

  const { sendMail, log } = req.app.locals;
  const description = [product.product_name, "INR " + order.price, "Campus pickup: " + product.meeting_location, "Order: " + order.id].join("\n");
  const results = await Promise.allSettled([
    sendMail({ to: product.seller.email, subject: "CampusMart order received", text: description + "\nBuyer: " + req.user.email }),
    sendMail({ to: req.user.email, subject: "CampusMart order placed", text: description + "\nSeller: " + product.seller.email })
  ]);
  if (results.some(result => result.status === "rejected")) log("warn", "order_mail_failed", { requestId: req.id });
  res.status(201).json({ message: "Order placed successfully", order });
};

exports.getMyOrders = async (req, res) => {
  res.json(await Order.find({ buyer: req.user._id })
    .populate("product", "product_name price image approval_status").sort({ createdAt: -1 }));
};

const detailedOrders = filter => Order.find(filter)
  .populate("product", "product_name price image seller").populate("buyer", "name email").sort({ createdAt: -1 });

exports.getSellerOrders = async (req, res) => {
  const products = await Product.find({ seller: req.user._id }).select("_id").lean();
  res.json(await detailedOrders({ product: { $in: products.map(product => product._id) } }));
};

exports.cancelOrder = async (req, res) => {
  const order = await Order.findById(req.params.orderId);
  if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found");
  if (!order.buyer.equals(req.user._id)) throw new ApiError(403, "FORBIDDEN", "Not authorized to cancel this order");
  if (order.order_status === "Cancelled") return res.json({ message: "Order already cancelled", order });
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, buyer: req.user._id, order_status: "Placed", payment_status: "Pending" },
    { $set: { order_status: "Cancelled" } }, { returnDocument: "after", runValidators: true }
  );
  if (!updated) throw new ApiError(409, "ORDER_NOT_CANCELLABLE", "Order can no longer be cancelled");
  if (!(await Order.exists({ product: order.product, order_status: { $in: ["Placed", "Completed"] } }))) {
    await Product.updateOne({ _id: order.product, approval_status: "Sold" }, { $set: { approval_status: "Approved" } }, { runValidators: true });
  }
  res.json({ message: "Order cancelled successfully", order: updated });
};

exports.getAllOrdersAdmin = async (req, res) => res.json(await detailedOrders({}));
