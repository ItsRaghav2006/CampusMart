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

async function commerceIndexConflicts() {
  const counts = {};
  for (const model of [Order, ...Object.values(require("../models/Commerce"))]) {
    for (const [keys, options] of model.schema.indexes()) {
      if (!options.unique) continue;
      const grouping = Object.fromEntries(Object.keys(keys).map(key => [key, "$" + key]));
      const [result] = await model.aggregate([
        { $match: options.partialFilterExpression || {} }, { $group: { _id: grouping, n: { $sum: 1 } } },
        { $match: { n: { $gt: 1 } } }, { $count: "count" }
      ]);
      counts[model.modelName + "/" + Object.keys(keys).join("+")] = result?.count || 0;
    }
  }
  return counts;
}
async function applyIndexes() {
  await User.createIndexes();
  await Promise.all([Category.createIndexes(), Product.createIndexes(), Order.createIndexes(), ...Object.values(require("../models/Commerce")).map(model => model.createIndexes())]);
}

async function requireAccountIndex() {
  // Initialise a fresh database, but leave populated databases to an explicit operator action.
  const collections = await User.db.db.listCollections({}, { nameOnly: true }).toArray();
  const models = [User, Product, Category, Order, ...Object.values(require("../models/Commerce"))];
  let populated = false;
  for (const model of models) {
    if (collections.some(c => c.name === model.collection.name) && await model.exists({})) { populated = true; break; }
  }
  if (!populated) return applyIndexes();
  for (const model of models.filter(m => m !== User)) {
    const required = model.schema.indexes().filter(([, options]) => options.unique);
    if (!required.length) continue;
    const actual = collections.some(c => c.name === model.collection.name) ? await model.collection.indexes() : [];
    for (const [keys, options] of required) {
      if (!actual.some(index => index.unique && JSON.stringify(index.key) === JSON.stringify(keys) &&
        JSON.stringify(index.partialFilterExpression) === JSON.stringify(options.partialFilterExpression))) {
        throw new Error("Commerce indexes missing. Inspect npm run db:indexes before provisioning.");
      }
    }
  }
  const indexes = await User.collection.indexes();
  if (!indexes.some(index => index.name === "email_casefold_unique" && index.unique &&
    index.key.email === 1 && index.collation?.locale === "en" && index.collation?.strength === 2)) {
    throw new Error("Run npm run db:indexes to inspect account collisions before enabling the required unique index");
  }
}

module.exports = { commerceIndexConflicts, countEmailConflicts, applyIndexes, requireAccountIndex };
