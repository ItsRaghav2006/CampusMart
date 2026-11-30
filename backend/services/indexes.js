const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");
const Category = require("../models/Category");

async function countEmailConflicts() {
  const conflicts = await User.aggregate([
    { $group: { _id: "$email", count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $count: "groups" }
  ]).collation({ locale: "en", strength: 2 });
  if (conflicts.length) return conflicts[0].groups;
  return 0;
}

async function applyIndexes() {
  await User.createIndexes();
  await Promise.all([Category.createIndexes(), Product.createIndexes(), Order.createIndexes()]);
}

async function requireAccountIndex() {
  // Initialise a fresh database, but leave populated databases to an explicit operator action.
  if (!(await User.exists({}))) return applyIndexes();
  const indexes = await User.collection.indexes();
  if (!indexes.some(index => index.name === "email_casefold_unique" && index.unique &&
    index.key.email === 1 && index.collation?.locale === "en" && index.collation?.strength === 2)) {
    throw new Error("Run npm run db:indexes to inspect account collisions before enabling the required unique index");
  }
}

module.exports = { countEmailConflicts, applyIndexes, requireAccountIndex };
