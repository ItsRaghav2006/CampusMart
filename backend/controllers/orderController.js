const Order = require("../models/Order");
const Product = require("../models/Product");
const sendEmail = require("../utils/sendEmail");
const { orderPlacedTemplate, orderConfirmationTemplate } = require("../templates/emailTemplates");
const User = require("../models/User");

// Place Order
exports.placeOrder = async (req, res) => {
  try {
    const product = await Product
  .findById(req.params.productId)
  .populate("seller", "name email");

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    if (product.approval_status !== "Approved") {
      return res.status(400).json({ message: "Product not available for purchase" });
    }

    if (product.seller._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: "You cannot buy your own product" });
    }

    // Prevent duplicate orders
    const existingOrder = await Order.findOne({
      buyer: req.user._id,
      product: product._id,
      order_status: { $in: ["Placed", "Completed"] }
    });

    if (existingOrder) {
      return res.status(400).json({
        message: "You have already ordered this product"
      });
    }

    const order = await Order.create({
      buyer: req.user._id,
      product: product._id,
      price: product.price
    });

    // Get buyer email
    const buyer = await User.findById(req.user._id);

    // Email to seller
    await sendEmail(
      product.seller.email,
      "CampusMart - New Order Received",
      orderPlacedTemplate({
        productName: product.product_name,
        price: product.price,
        condition: product.product_condition,
        image: product.image,
        location: product.meeting_location,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        orderId: order._id
      })
    );

    // Email to buyer
    await sendEmail(
      buyer.email,
      "CampusMart - Order Confirmation",
      orderConfirmationTemplate({
        productName: product.product_name,
        price: product.price,
        condition: product.product_condition,
        image: product.image,
        sellerName: product.seller.name,
        sellerEmail: product.seller.email,
        orderId: order._id
      })
    );

    product.approval_status = "Sold";
    await product.save();

    res.status(201).json({
      message: "Order placed successfully",
      order
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get My Orders (Buyer)
exports.getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ buyer: req.user._id })
      .populate("product", "product_name price image approval_status")
      .sort({ createdAt: -1 });

    res.json(orders);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get Seller Orders
exports.getSellerOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate({
        path: "product",
        select: "product_name price image seller"
      })
      .populate("buyer", "name email")
      .sort({ createdAt: -1 });

    // Filter only orders where logged-in user is seller
    const sellerOrders = orders.filter(order =>
      order.product && 
      order.product.seller.toString() === req.user._id.toString()
    );

    res.json(sellerOrders);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Cancel Order (Buyer Only)
exports.cancelOrder = async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId).populate("product");

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    // Only buyer can cancel
    if (order.buyer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    // Cannot cancel completed order
    if (order.order_status === "Completed") {
      return res.status(400).json({ message: "Completed orders cannot be cancelled" });
    }

    // Update order status
    order.order_status = "Cancelled";
    await order.save();

    // Make product available again (if not completed)
    if (order.product && order.product.approval_status === "Sold") {
      order.product.approval_status = "Approved";
      await order.product.save();
    }

    res.json({
      message: "Order cancelled successfully",
      order
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Simulate Payment
exports.simulatePayment = async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);

    if (!order) {
      return res.status(404).json({ message: "Order not found" });
    }

    if (order.buyer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" });
    }

    order.payment_status = "Paid";
    order.order_status = "Completed";

    await order.save();

    res.json({
      message: "Payment successful",
      order
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// ADMIN - GET ALL ORDERS
exports.getAllOrdersAdmin = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate({
        path: "product",
        select: "product_name price image seller"
      })
      .populate("buyer", "name email")
      .sort({ createdAt: -1 });

    res.json(orders);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};