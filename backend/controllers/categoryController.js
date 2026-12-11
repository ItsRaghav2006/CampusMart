const Category = require("../models/Category");
const Product = require("../models/Product");
const { ApiError } = require("../middleware/errors");

exports.getCategories = async (req, res) => {
  const [categories, counts] = await Promise.all([
    Category.find().lean(),
    Product.aggregate([{ $match: { approval_status: "Approved" } }, { $group: { _id: "$category", count: { $sum: 1 } } }])
  ]);
  const byId = new Map(counts.map(entry => [String(entry._id), entry.count]));
  res.json(categories.map(category => ({ ...category, productCount: byId.get(String(category._id)) ?? 0 })));
};

exports.createCategory = async (req, res) => {
  res.status(201).json(await Category.create({ name: req.body.name }));
};

exports.deleteCategory = async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw new ApiError(404, "NOT_FOUND", "Category not found");
  if (await Product.exists({ category: category._id })) throw new ApiError(409, "CATEGORY_IN_USE", "Category is used by listings");
  await category.deleteOne();
  res.json({ message: "Category deleted successfully" });
};
