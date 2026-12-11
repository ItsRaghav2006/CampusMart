const router = require("express").Router();
const { z } = require("zod");
const protect = require("../middleware/authMiddleware");
const admin = require("../middleware/adminMiddleware");
const { validate, params } = require("../validation/schemas");
const { Conversation, Message, Offer, Wish, Activity, Review } = require("../models/Commerce");
const Product = require("../models/Product");
const Order = require("../models/Order");
const { tx, fail, role } = require("../services/commerce");
const { rateLimit } = require("express-rate-limit");
const id = z.string().regex(/^[a-f0-9]{24}$/i);
const page = z.strictObject({ before: id.optional() });
const cursor = req => req.query.before ? { _id: { $lt: req.query.before } } : {};
const members = req => ({ $or: [{ buyer: req.user._id }, { seller: req.user._id }] });
const activity = (user, product, kind, session) => Activity.create([{ user, product, kind }], { session });
const { notify } = require("../services/notifications");
const input = body => validate({ params: params(), body: z.strictObject(body) });
router.use(protect, protect.verifiedCampus);
async function describeThreads(items, req) {
  await Conversation.populate(items, [
    {path: "product", model: Product, select: "product_name price image"},
    {path: "buyer seller", model: "User", select: "name"}
  ]);
  await Promise.all(items.map(async item => {
    const partner = String(item.buyer?._id) === req.user.id ? item.seller : item.buyer;
    item.partnerName = partner?.name || "Former member";
    item.listing = item.product;
    item.product = item.product?._id;
    item.buyer = item.buyer?._id;
    item.seller = item.seller?._id;
    const [last, unread] = await Promise.all([
      Message.findOne({thread: item._id}).sort({_id: -1}).select("text createdAt").lean(),
      Message.countDocuments({thread: item._id, recipient: req.user._id, read: false})
    ]);
    item.preview = last?.text.slice(0, 90);
    item.lastMessageAt = last?.createdAt;
    item.unread = unread;
  }));
  return items;
}
router.get("/threads", validate({query:page}), async (req,res)=>{
  const items = await Conversation.find({...members(req),...cursor(req)}).sort({_id:-1}).limit(30).lean();
  res.json(await describeThreads(items,req));
});
router.get("/threads/:id", validate({params:params()}), async (req,res)=>{
  const item = await threadFor(req);
  const [thread] = await describeThreads([item.toObject()],req);
  res.json(thread);
});
router.post("/threads/:id", input({}), async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, approval_status: "Approved" });
  if (!product || product.seller.equals(req.user._id)) fail("Choose another seller's approved listing");
  const filter = { buyer: req.user._id, product: product._id };
  const thread = await Conversation.findOneAndUpdate(filter, { $setOnInsert: { ...filter, seller: product.seller } }, { upsert: true, returnDocument: "after" });
  res.json(thread);
});
async function threadFor(req) {
  const thread = await Conversation.findOne({ _id: req.params.id, ...members(req) });
  if (!thread) fail("Conversation not found", 404);
  return thread;
}
router.get("/threads/:id/messages", validate({ params: params(), query: page }), async (req, res) => {
  const thread = await threadFor(req);
  const rows = await Message.find({ thread: thread._id, ...cursor(req) }).sort({ _id: -1 }).limit(40);
  await Message.updateMany({ _id: { $in: rows.map(m => m._id) }, recipient: req.user._id }, { read: true });
  res.json(rows.reverse());
});
// Serialize keyed creations on their thread so concurrent retries see the committed record.
async function priorCreation(model,thread,actor,requestKey,session) {
  if (!requestKey) return null;
  await Conversation.updateOne({_id:thread},{$inc:{__v:1}},{session});
  return model.findOne({thread,requestKey,...actor}).session(session);
}
router.post("/threads/:id/messages", rateLimit({ windowMs: 60000, limit: 30, keyGenerator: req => req.user.id }),
  input({ text: z.string().trim().min(1).max(1500), requestKey:z.uuid().optional() }), async (req, res) => {
    const thread = await threadFor(req);
    const recipient = thread.buyer.equals(req.user._id) ? thread.seller : thread.buyer;
    const message = await tx(async session => {
      const {requestKey,text} = req.body;
      const prior = await priorCreation(Message,thread._id,{sender:req.user._id},requestKey,session);
      if (prior && prior.text !== text) fail("Message retry changed its text");
      if (prior) return prior;
      const [msg] = await Message.create([{ requestKey, thread: thread._id, sender: req.user._id, recipient, text: req.body.text }], { session });
      await notify(recipient, "message", "message/" + msg.id, session, { thread:thread._id });
      return msg;
    });
    res.status(201).json(message);
  });
router.get("/threads/:id/offers", validate({ params: params(), query: page }), async (req, res) => {
  const thread = await threadFor(req);
  res.json(await Offer.find({ thread: thread._id, ...cursor(req) }).sort({ _id: -1 }).limit(30));
});
const minor = z.number().int().positive().max(1000000000);
router.post("/threads/:id/offers", input({ minor, requestKey:z.uuid().optional() }), async (req, res) => {
  const thread = await threadFor(req);
  if (!thread.buyer.equals(req.user._id)) fail("Buyer initiates offers", 403);
  const offer = await tx(async session => {
    const {requestKey} = req.body;
    const prior = await priorCreation(Offer,thread._id,{buyer:req.user._id},requestKey,session);
    if (prior && prior.history[0].minor !== req.body.minor) fail("Offer retry changed its amount");
    if (prior) return prior;
    const [row] = await Offer.create([{ requestKey, product: thread.product, seller: thread.seller, buyer: thread.buyer, thread: thread._id,
      proposer: req.user._id, minor: req.body.minor, expires: new Date(Date.now() + 86400000), status: "open",
      history: [{ action: "submitted", actor: req.user._id, minor: req.body.minor, at: new Date() }] }], { session });
    await notify(thread.seller, "offer", "offer/" + row.id, session, { thread:thread._id });
    await activity(req.user._id, thread.product, "offer", session);
    return row;
  });
  res.status(201).json(offer);
});
router.post("/offers/:id", input({ action: z.enum(["accept", "reject", "counter", "cancel"]), minor: minor.optional(), requestKey:z.uuid().optional() }), async (req, res) => {
  res.json(await tx(async session => {
    const offer = await Offer.findOne({ _id: req.params.id, ...members(req) }).session(session);
    if (!offer) fail("Offer not found", 404);
    const retry = req.body.requestKey && offer.history.find(entry=>entry.requestKey===req.body.requestKey && entry.actor.equals(req.user._id));
    if (retry) {
      if (retry.action!==req.body.action || (retry.action==="counter" && retry.minor!==req.body.minor)) fail("Offer retry changed its terms");
      return offer;
    }
    if (offer.status !== "open" || offer.expires <= new Date()) fail("Offer closed or expired");
    const { action, minor } = req.body;
    if ((action === "cancel") !== offer.proposer.equals(req.user._id)) fail("Wrong participant for this action", 403);
    if ((action === "counter") !== Boolean(minor)) fail("Counteroffer amount required", 400);
    if (action === "counter") {
      offer.minor = minor;
      offer.proposer = req.user._id;
    } else offer.status = { accept: "accepted", reject: "rejected", cancel: "cancelled" }[action];
    offer.history.push({ requestKey:req.body.requestKey, action, actor: req.user._id, minor: offer.minor, at: new Date() });
    await offer.save({ session });
    await notify(offer.buyer.equals(req.user._id) ? offer.seller : offer.buyer, "offer_" + action, offer.id + "/" + offer.history.length, session, { thread:offer.thread });
    if (action === "accept") await activity(req.user._id, offer.product, "accept", session);
    return offer;
  }));
});
router.get("/wishlist", validate({ query: page }), async (req, res) => {
  const rows = await Wish.find({ user: req.user._id, ...cursor(req) }).sort({ _id: -1 }).limit(30).lean();
  for (const row of rows) row.productId = row.product;
  await Wish.populate(rows, { path: "product", match: { approval_status: { $in: ["Sold", "Approved"] } }, select: "product_name price availability approval_status image product_condition meeting_location" });
  res.json(rows);
});
for (const method of ["put", "delete"]) router[method]("/wishlist/:id", input({}), async (req, res) => {
  await tx(async session => {
    const filter = { user: req.user._id, product: req.params.id };
    if (method === "put" && !await Product.exists({ _id: req.params.id, seller: {$ne:req.user._id}, approval_status: "Approved" }).session(session)) fail("Listing unavailable");
    const changed = method === "put" ? (await Wish.updateOne(filter, { $setOnInsert: filter }, { upsert: true, session })).upsertedCount :
      (await Wish.deleteOne(filter, { session })).deletedCount;
    if (changed) await activity(req.user._id, req.params.id, method === "put" ? "wish" : "unwish", session);
  });
  res.sendStatus(204);
});
router.post("/reviews/:id", input({ rating: z.number().int().min(1).max(5), text: z.string().trim().max(600).optional() }), async (req, res) => {
  const order = await Order.findById(req.params.id);
  const side = order && role(order, req.user);
  if (!side || order.reservation !== "fulfilled" || order.buyer.equals(order.seller)) fail("Completed participant transaction required", 403);
  const subject = side === "buyer" ? order.seller : order.buyer;
  const review = await tx(async session => {
    const [row] = await Review.create([{ order:order._id, author:req.user._id, subject, ...req.body }], { session });
    await notify(subject, "new_review", "review/" + row.id, session, { order:order._id });
    return row;
  });
  res.status(201).json(review);
});
router.get("/reputation/:id", validate({ params: params(), query: page }), async (req, res) => {
  const subject = new (require("mongoose").Types.ObjectId)(req.params.id);
  const filter = { subject, hidden: { $ne: true } };
  const [aggregate] = await Review.aggregate([{ $match: filter }, { $group: { _id: null, average: { $avg: "$rating" }, count: { $sum: 1 } } }]);
  res.json({ count: aggregate?.count || 0, average: aggregate?.average ?? null, reviews: await Review.find({ ...filter, ...cursor(req) }).select("rating text createdAt").sort({ _id: -1 }).limit(20) });
});
router.post("/reviews/:id/report", input({}), async (req, res) => {
  if (!(await Review.updateOne({ _id: req.params.id }, { reported: true })).matchedCount) fail("Review not found", 404);
  res.sendStatus(204);
});
router.get("/reported", admin, validate(), async (req, res) => res.json(await Review.find({ reported: true }).limit(50)));
router.put("/reviews/:id/moderate", admin, input({ hidden: z.boolean() }), async (req, res) => {
  if (!(await Review.updateOne({ _id: req.params.id }, { hidden: req.body.hidden, reported: false })).matchedCount) fail("Review not found", 404);
  res.sendStatus(204);
});
module.exports = router;
