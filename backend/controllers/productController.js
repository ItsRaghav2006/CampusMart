const Product = require("../models/Product");
const Category = require("../models/Category");
const Order = require("../models/Order");
const { ApiError } = require("../middleware/errors");
const { removeManaged, withImage } = require("../services/images");
const { isVerified } = require("../services/identity");

async function checkCategory(category) {
  if (!(await Category.exists({ _id: category }))) throw new ApiError(400, "INVALID_CATEGORY", "Invalid category");
}

const notFound = () => new ApiError(404, "NOT_FOUND", "Product not found");
const inUse = () => new ApiError(409, "LISTING_IN_USE", "Listing is linked to an active or completed order");

exports.addProduct = async (req, res) => {
  await checkCategory(req.body.category);
  const product = await withImage(req, null, image => Product.create({ ...req.body, seller: req.user._id, image }));
  res.status(201).json({ message: "Product submitted for approval", product });
};

exports.getApprovedProducts = async (req, res) => {
  const { page = 1, keyword, category, sort } = req.input.query;
  const limit = 6;
  await require("../services/commerce").expire();
  const filter = { approval_status: "Approved", allocation: null };
  if (keyword) filter.product_name = { $regex: RegExp.escape(keyword), $options: "i" };
  if (category) filter.category = category;
  const sorting = { low: { price: 1, _id: 1 }, high: { price: -1, _id: 1 }, newest: { createdAt: -1, _id: -1 } };
  const [totalProducts, products] = await Promise.all([
    Product.countDocuments(filter),
    Product.find(filter).populate("seller", "name").populate("category", "name")
      .sort(sorting[sort] ?? sorting.newest).skip((page - 1) * limit).limit(limit)
  ]);
  if (keyword && req.user) await require("../models/Commerce").Activity.create({ user: req.user._id, kind: "search" });
  res.json({ currentPage: page, totalPages: Math.ceil(totalProducts / limit), totalProducts, products });
};

exports.updateApprovalStatus = async (req, res) => {
  const { status } = req.body;
  const product = await require("../services/commerce").tx(async session => {
    const listing = await Product.findOne({ _id:req.params.id, allocation:null, approval_status:{ $in:["Pending","Approved","Rejected"] } }).select("+lastApprovedPrice").session(session);
    if (!listing || listing.approval_status === status) return listing;
    if (status === "Approved") {
      const event = listing.lastApprovedPrice > listing.price ? "wishlist_price_drop" : "wishlist_available";
      await require("../services/notifications").wishlistUpdate(listing._id,event,"approval/" + require("node:crypto").randomUUID(),session);
      listing.lastApprovedPrice = listing.price;
    }
    listing.approval_status = status;
    await listing.save({ session });
    await require("../services/notifications").notify(listing.seller, "listing_" + status.toLowerCase(), "moderation/" + require("node:crypto").randomUUID(), session, { product:listing._id });
    return listing;
  });
  if (!product) {
    if (await Product.exists({ _id: req.params.id })) throw inUse();
    throw notFound();
  }
  res.json({ message: "Product " + status, product });
};

exports.getSingleProduct = async (req, res) => {
  const product = await Product.findById(req.params.id).populate("seller", "name").populate("category", "name");
  if (!product) throw notFound();
  const owner = req.user && product.seller?._id.equals(req.user._id);
  const admin = req.user?.role === "admin" && isVerified(req.user, req.app.locals.config);
  if (!["Approved", "Sold"].includes(product.approval_status) && !owner && !admin) throw notFound();
  if (req.user) await require("../models/Commerce").Activity.create({ user: req.user._id, product: product._id, kind: "view" });
  res.json(product);
};

exports.getPendingProducts = async (req, res) => {
  res.json(await Product.find({ approval_status: "Pending" }).populate("seller", "name").sort({ createdAt: -1 }));
};

exports.deleteProduct = async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw notFound();
  if (!product.seller.equals(req.user._id) && req.user.role !== "admin") {
    throw new ApiError(403, "FORBIDDEN", "Not authorized to delete this product");
  }
  if (product.approval_status === "Sold" || await Order.exists({ product: product._id })) throw inUse();
  const result = await Product.deleteOne({ _id: product._id, allocation: null, approval_status: { $ne: "Sold" } });
  if (!result.deletedCount) throw inUse();
  await removeManaged(req, product.image);
  res.json({ message: "Product deleted successfully" });
};

exports.requireListingOwner = async (req, res, next) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw notFound();
  if (!product.seller.equals(req.user._id)) throw new ApiError(403, "FORBIDDEN", "Not authorized to update this product");
  if (product.approval_status === "Sold") throw inUse();
  req.listing = product;
  next();
};

exports.updateProduct = async (req, res) => {
  const product = req.listing;
  if (req.body.category) await checkCategory(req.body.category);
  const updated = await withImage(req, product.image, async image => {
    const record = await Product.findOneAndUpdate(
      { _id: product._id, seller: req.user._id, allocation: null, approval_status: { $ne: "Sold" }, ...(image && { image: product.image || { $in: ["", null] } }) },
      { $set: { ...req.body, ...(product.approval_status === "Approved" && { lastApprovedPrice:product.price }), ...(image && { image }), approval_status: "Pending" } },
      { returnDocument: "after", runValidators: true }
    );
    if (!record) throw new ApiError(409, "LISTING_CHANGED", "Listing changed. Refresh and try again.");
    return record;
  });
  res.json({ message: "Product updated and sent for re-approval", product: updated });
};

exports.getAllProductsAdmin = async (req, res) => {
  res.json(await Product.find().populate("seller", "name").populate("category", "name").sort({ createdAt: -1 }));
};
