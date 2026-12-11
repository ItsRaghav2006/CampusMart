const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");

exports.getDashboardStats = async (req, res) => {
  const [totalUsers, totalProducts, pendingProducts, totalOrders, revenue] = await Promise.all([
    User.countDocuments(), Product.countDocuments(), Product.countDocuments({ approval_status: "Pending" }),
    Order.countDocuments(), Order.aggregate([{ $match: { payment_status: "Paid" } }, { $group: { _id: null, total: { $sum: "$price" } } }])
  ]);
  res.json({ totalUsers, totalProducts, pendingProducts, totalOrders, totalRevenue: revenue[0]?.total ?? 0 });
};
