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
  for (const name of defaultCategories) {
    await Category.updateOne({ name }, { $setOnInsert: { name } }, { upsert: true });
  }
};

module.exports = seedCategories;
