const Order = require("../models/Order");
const Product = require("../models/Product");
const commerce = require("../services/commerce");

exports.placeOrder = async (req, res) => {
  const order = await commerce.reserve(req);
  res.status(201).json({ message: "Checkout reserved", order });
};

exports.getMyOrders = async (req, res) => {
  await commerce.expire({ buyer: req.user._id });
  res.json(await Order.find({ buyer: req.user._id })
    .populate("product", "product_name price image approval_status").sort({ createdAt: -1 }));
};

const detailedOrders = filter => Order.find(filter)
  .populate("product", "product_name price image seller").populate("buyer", "name email").sort({ createdAt: -1 });

exports.getSellerOrders = async (req, res) => {
  const products = await Product.find({ seller: req.user._id }).select("_id").lean();
  res.json(await detailedOrders({ product: { $in: products.map(product => product._id) } }));
};

exports.cancelOrder = async (req, res) => res.json(await commerce.transition(req, "cancel"));

exports.getAllOrdersAdmin = async (req, res) => res.json(await detailedOrders({}));
