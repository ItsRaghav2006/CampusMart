const Category = require("../models/Category");

const defaultCategories = [
  "Books",
  "Electronics",
  "Notes",
  "Lab Equipment",
  "Furniture",
  "Accessories",
  "Hostel Essentials"
];

const seedCategories = async () => {
  try {
    for (let name of defaultCategories) {
      const exists = await Category.findOne({ name });
      if (!exists) {
        await Category.create({ name });
      }
    }
    console.log("Default categories checked/inserted");
  } catch (error) {
    console.log("Category seeding error:", error.message);
  }
};

module.exports = seedCategories;