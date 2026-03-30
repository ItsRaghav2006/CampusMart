const fs = require("fs");
const path = require("path");
const Product = require("../models/Product");
const sendEmail = require("../utils/sendEmail");
const { productApprovedTemplate } = require("../templates/emailTemplates");

// Add Product
exports.addProduct = async (req, res) => {
  try {
    const { product_name, price, description, product_condition, category, meeting_location } = req.body;
    console.log("Price received:", price);
    const imagePath = req.file ? req.file.path : null;

    const Category = require("../models/Category");

    const categoryExists = await Category.findById(category);
    if (!categoryExists) {
      return res.status(400).json({ message: "Invalid category" });
    }

    const product = await Product.create({
    seller: req.user._id,
    product_name,
    price: Number(price),
    description,
    product_condition,
    category,
    meeting_location,
    image: imagePath
    });

    res.status(201).json({
      message: "Product submitted for approval",
      product
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get All Approved Products
exports.getApprovedProducts = async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = 6;
    const skip = (page - 1) * limit;

    const keyword = req.query.keyword
      ? {
          product_name: {
            $regex: req.query.keyword,
            $options: "i"
          }
        }
      : {};

    const category = req.query.category
      ? { category: req.query.category }
      : {};

    // Sorting logic
    let sortOption = {};
    if (req.query.sort === "low") sortOption = { price: 1 };
    if (req.query.sort === "high") sortOption = { price: -1 };
    if (req.query.sort === "newest") sortOption = { createdAt: -1 };

    const totalProducts = await Product.countDocuments({
      approval_status: "Approved",
      ...keyword,
      ...category
    });

    const products = await Product.find({
      approval_status: "Approved",
      ...keyword,
      ...category
    })
      .populate("seller", "name")
      .populate("category", "name")
      .sort(sortOption)
      .skip(skip)
      .limit(limit);

    res.json({
      currentPage: page,
      totalPages: Math.ceil(totalProducts / limit),
      totalProducts,
      products
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Approve or Reject Product (Admin Only)
exports.updateApprovalStatus = async (req, res) => {
  try {
    const { status } = req.body;

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      { approval_status: status },
      { returnDocument: "after" }
    );

    if (!updatedProduct) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json({
      message: `Product ${status}`,
      product: updatedProduct
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

exports.getSingleProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate("seller", "name email")
      .populate("category", "name");

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    res.json(product);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Get Pending Products (Admin Only)
exports.getPendingProducts = async (req, res) => {
  try {
    const products = await Product.find({ approval_status: "Pending" })
      .populate("seller", "name email")
      .sort({ createdAt: -1 });

    res.json(products);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Delete Product (Seller + admin only)
exports.deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    // Check ownership
   // Allow seller OR admin
    if (
      product.seller.toString() !== req.user._id.toString() &&
      req.user.role !== "admin"
    ) {
      return res.status(403).json({ message: "Not authorized to delete this product" });
    }

    // Delete image file if exists
    if (product.image) {
      const imagePath = path.join(__dirname, "..", product.image);

      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    }

    await product.deleteOne();

    res.json({ message: "Product and image deleted successfully" });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Update Product (Seller Only)
exports.updateProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    // Ownership check
    if (product.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized to update this product" });
    }

    const { product_name, price, description, product_condition, meeting_location } = req.body;

    // Update fields if provided
    if (product_name) product.product_name = product_name;
    if (price) product.price = price;
    if (description) product.description = description;
    if (product_condition) product.product_condition = product_condition;
    if (meeting_location) product.meeting_location = meeting_location;

    // If new image uploaded
    if (req.file) {
      const fs = require("fs");
      const path = require("path");

      // Delete old image if exists
      if (product.image) {
        const oldImagePath = path.join(__dirname, "..", product.image);
        if (fs.existsSync(oldImagePath)) {
          fs.unlinkSync(oldImagePath);
        }
      }

      // Save new image path
      product.image = req.file.path;
    }

    // When updated, reset approval to Pending
    product.approval_status = "Pending";

    await product.save();

    res.json({
      message: "Product updated and sent for re-approval",
      product
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.getAllProductsAdmin = async (req, res) => {
  try {
    const products = await Product.find()
      .populate("seller", "name")
      .populate("category", "name")
      .sort({ createdAt: -1 });

    res.json(products);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};