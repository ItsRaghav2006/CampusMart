const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");

exports.getDashboardStats = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalProducts = await Product.countDocuments();
    const pendingProducts = await Product.countDocuments({ approval_status: "Pending" });
    const totalOrders = await Order.countDocuments();

    const paidOrders = await Order.find({ payment_status: "Paid" });

    const totalRevenue = paidOrders.reduce((sum, order) => {
      return sum + order.price;
    }, 0);

    res.json({
      totalUsers,
      totalProducts,
      pendingProducts,
      totalOrders,
      totalRevenue
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};