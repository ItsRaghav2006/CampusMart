const Category = require("../models/Category");
const Product = require("../models/Product");

exports.getCategories = async (req, res) => {
  try {
    const categories = await Category.find();

    // Add product count for each category
    const categoriesWithCount = await Promise.all(
      categories.map(async (cat) => {
        const count = await Product.countDocuments({
          category: cat._id
        });

        return {
          ...cat._doc,
          productCount: count
        };
      })
    );

    res.json(categoriesWithCount);

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Admin create category
exports.createCategory = async (req, res) => {
  try {
    const { name } = req.body;

    const exists = await Category.findOne({ name });
    if (exists) {
      return res.status(400).json({ message: "Category already exists" });
    }

    const category = await Category.create({ name });

    res.status(201).json(category);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.deleteCategory = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if(!category) {
      return res.status(404).json({message: "Category not found"});
    }

    const isUsed = await Product.findOne({category: category._id});

    if(isUsed) {
      return res.status(400).json({message: "Cannot detete category.It is used in products"});
    }

    await category.deleteOne();
    
    res.json({message: "Category deleted succrssfully"});
  } catch (error) {
    res.status(500).json({message: error.message});
  }
};