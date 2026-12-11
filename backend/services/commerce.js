const mongoose = require("mongoose");
const crypto = require("node:crypto");
const Order = require("../models/Order");
const Product = require("../models/Product");
const { Code, Location } = require("../models/Commerce");
const { ApiError } = require("../middleware/errors");
const fail = (message, status = 409) => { throw new ApiError(status, "COMMERCE_ERROR", message); };
const tx = fn => mongoose.connection.transaction(fn, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });

async function record(order, event, actor, session) {
  const detail = event === "resolve" ? { notes: order.dispute.resolution } :
    event === "dispute" || event === "fulfillment_deadline" ? { reason: order.dispute.reason, notes: order.dispute.description } : {};
  order.history.push({ event, actor, at: new Date(), ...detail });
  await order.save({ session });
  for (const user of [order.buyer, order.seller].filter(Boolean)) {
    await require("./notifications").notify(user, event, order.id + "/" + order.history.length, session, {
      order:order._id, audience:order.buyer?.equals(user) ? "buyer" : "seller",
      emailEvent:event === "offline" && order.payment_status === "Mutual" ? "mutual" : event
    });
  }
  if (event === "dispute" || event === "fulfillment_deadline") {
    const admins = await require("../models/User").distinct("_id",{
      role:"admin",emailVerifiedAt:{ $type:"date" },_id:{ $nin:[order.buyer,order.seller] }
    }).session(session);
    for (const user of admins) await require("./notifications").notify(user,"dispute_review",
      order.id + "/" + order.history.length,session,{order:order._id,audience:"admin"});
  }
}

async function release(order, status, actor, session) {
  const released = await Product.updateOne({ _id: order.product, allocation: order._id },
    { $unset: { allocation: "" }, $set: { availability: "available" } }, { session });
  if (!released.modifiedCount) fail("Inventory ownership changed. Administrative review required.");
  order.order_status = status;
  order.reservation = "released";
  await Code.deleteOne({ _id: order._id }, { session });
  await require("./notifications").wishlistUpdate(order.product,"wishlist_available","released/" + order.id,session);
  await record(order, status, actor, session);
}

async function expire(filter = {}) {
  const rows = await Order.find({ ...filter, reservation: "held", expiresAt: { $lte: new Date() } }).select("_id").limit(100).lean();
  for (const row of rows) {
    await tx(async session => {
      const order = await Order.findOne({ _id: row._id, reservation: "held", expiresAt: { $lte: new Date() } }).session(session);
      if (order) await release(order, "Expired", null, session);
    });
  }
}

async function reserve(req) {
  const productId = req.params.productId;
  await expire({ product: productId });
  return tx(async session => {
    const buyer = req.user._id;
    const requestKey = req.body.requestKey;
    if (requestKey) {
      const repeat = await Order.findOne({ product: productId, buyer, requestKey }).session(session);
      if (repeat) {
        if (repeat.delivery !== (req.body.delivery || "pickup") || String(repeat.offer || "") !== (req.body.offer || "")) fail("Idempotency key was used for a different checkout");
        return repeat;
      }
    }
    const product = await Product.findById(productId).select("+allocation").session(session);
    if (!product || product.approval_status !== "Approved") fail("Listing unavailable");
    if (product.seller.equals(buyer)) fail("Cannot purchase your own listing", 400);
    if (product.allocation) {
      const active = await Order.findById(product.allocation).session(session);
      if (active?.buyer.equals(buyer) && (!requestKey || active.requestKey === requestKey)) return active;
      fail("Listing has already been reserved");
    }
    if (await Order.exists({ product: productId, reservation: { $exists: false }, order_status: { $in: ["Placed", "Completed"] } }).session(session)) fail("Listing has an existing order");
    const delivery = req.body.delivery || "pickup";
    if (delivery === "delivery" && !product.deliveryEnabled) fail("Seller delivery unavailable");
    const feeMinor = delivery === "delivery" ? product.deliveryFeeMinor : 0;
    let itemMinor = Math.round(product.price * 100);
    if (!Number.isSafeInteger(itemMinor) || itemMinor <= 0) fail("Invalid listing price");
    if (req.body.offer) {
      const offer = await require("../models/Commerce").Offer.findOne({ _id: req.body.offer, product: productId, buyer, status: "accepted", expires: { $gt: new Date() } }).session(session);
      if (!offer) fail("Accepted offer unavailable");
      itemMinor = offer.minor;
      offer.status = "redeemed";
      await offer.save({ session });
    }
    const totalMinor = itemMinor + feeMinor;
    const order = new Order({ buyer, seller: product.seller, product: productId, price: totalMinor / 100,
      totalMinor, feeMinor, delivery, requestKey, offer: req.body.offer, reservation: "held", fulfillment: "unscheduled",
      expiresAt: new Date(Date.now() + req.app.locals.config.CHECKOUT_MINUTES * 60000) });
    const won = await Product.updateOne({ _id: productId, allocation: null, approval_status: "Approved" },
      { $set: { allocation: order._id, availability: "reserved" } }, { session });
    if (!won.modifiedCount) fail("Listing unavailable");
    await record(order, "reserved", buyer, session);
    return order;
  });
}

async function allocate(order, actor, config, session) {
  if (order.reservation !== "held" || order.expiresAt <= new Date()) fail("Reservation expired");
  const result = await Product.updateOne({ _id: order.product, allocation: order._id, availability: "reserved" },
    { $set: { availability: "allocated" } }, { session });
  if (!result.modifiedCount) fail("Listing unavailable");
  order.reservation = "allocated";
  order.order_status = "Confirmed";
  order.deadline = new Date(Date.now() + config.FULFILLMENT_DAYS * 86400000);
  await record(order, "confirmed", actor, session);
}

function role(order, user) {
  if (order.buyer.equals(user._id)) return "buyer";
  if (order.seller?.equals(user._id)) return "seller";
  return null;
}
function authorized(actual, expected) { if (actual !== expected) fail("Action forbidden", 403); }
function codeHash(order, code, key) { return crypto.createHmac("sha256", key).update(order.id + "|" + code).digest("hex"); }

async function transition(req, action) {
  await expire({ _id: req.params.orderId });
  const result = await tx(async session => {
    const order = await Order.findById(req.params.orderId).session(session);
    if (!order) fail("Order not found", 404);
    const actor = req.user._id;
    const side = role(order, req.user);
    if (action === "resolve") {
      authorized(req.user.role, "admin");
      if (side) fail("Another administrator must review this dispute",403);
    }
    else if (!side) fail("Order participant required", 403);
    const { config } = req.app.locals;
    const body = req.body;
    if (action === "cancel") {
      if (order.order_status === "Cancelled") return { order };
      order.cancellationReason = body?.reason || side + "_cancelled";
      if (!order.reservation) {
        if (side !== "buyer" || order.order_status !== "Placed" || order.payment_status !== "Pending") fail("Legacy order requires review");
        order.order_status = "Cancelled";
        await record(order, "legacy_cancelled", actor, session);
        if (!await Order.exists({ product: order.product, _id: { $ne: order._id }, order_status: { $in: ["Placed","Confirmed","Completed"] } }).session(session)) {
          await Product.updateOne({ _id: order.product, approval_status: "Sold", allocation: null }, { approval_status: "Approved", availability: "available" }, { session });
        }
        return { order };
      }
      if (order.payment_status === "Paid" && order.reservation === "allocated") {
        order.payment_status = "RefundRequired";
        order.dispute = { status: "open", reason: "cancellation", description: "Participant requested cancellation of captured sandbox payment" };
        await Code.deleteOne({ _id: order._id }, { session });
        await record(order, "refund_required", actor, session);
        return { order };
      }
      if (!["held", "allocated"].includes(order.reservation) || order.dispute.status === "open" ||
        !["Pending", "Failed", "Refunded"].includes(order.payment_status)) fail("Open a dispute for this order");
      await release(order, "Cancelled", actor, session);
      return { order };
    }
    if (action === "confirm") {
      authorized(side, "buyer");
      if (order.reservation === "allocated" && order.method === body.method) return { order };
      if (order.method === "razorpay") fail("Online checkout already started");
      order.method = body.method;
      await allocate(order, actor, config, session);
      return { order };
    }
    if (action === "resolve") {
      if (order.dispute.status !== "open") fail("No open dispute");
      order.dispute.status = "resolved";
      order.dispute.resolution = body.notes;
      if (order.reservation === "allocated" && order.deadline <= new Date()) {
        order.deadline = new Date(Date.now() + config.FULFILLMENT_DAYS * 86400000);
      }
    } else if (action === "dispute") {
      if (!["allocated", "fulfilled"].includes(order.reservation) && order.payment_status !== "RefundRequired") fail("Order ineligible for dispute");
      if (order.dispute.status === "open") fail("Dispute already open");
      order.dispute = { status: "open", reason: body.reason, description: body.description };
      await Code.deleteOne({ _id: order._id }, { session });
    } else {
      if (order.reservation !== "allocated" || order.dispute.status === "open") fail("Order unavailable for this action");
      if (action === "propose") {
        if (body.time <= new Date() || body.time > order.deadline) fail("Select a time before the fulfillment deadline");
        const location = await Location.findOne({ _id: body.location, active: true }).session(session);
        if (!location) fail("Pickup location unavailable");
        order.schedule = { location: location._id, name: location.name, time: body.time, proposer: actor };
        order.fulfillment = "proposed";
        await Code.deleteOne({ _id: order._id }, { session });
      } else if (action === "accept" || action === "reject") {
        if (order.fulfillment !== "proposed" || order.schedule.proposer.equals(actor)) fail("Counterparty proposal required");
        if (action === "accept" && (order.schedule.time <= new Date() || !await Location.exists({ _id: order.schedule.location, active: true }).session(session))) fail("Proposal no longer available");
        order.fulfillment = action === "accept" ? "scheduled" : "unscheduled";
      } else if (action === "ready") {
        authorized(side, "seller");
        if (order.fulfillment !== "scheduled") fail("Accepted schedule required");
        order.fulfillment = "ready";
      } else if (action === "missed") {
        if (!["ready", "scheduled"].includes(order.fulfillment) || order.schedule.time > new Date()) fail("Pickup has not been missed");
        order.fulfillment = "missed";
        await Code.deleteOne({ _id: order._id }, { session });
      } else if (action === "offline") {
        if (!["cash", "upi"].includes(order.method) || order.fulfillment !== "ready") fail("Offline confirmation requires pickup readiness");
        const own = side === "buyer" ? "BuyerReported" : "SellerConfirmed";
        if ([own, "Mutual"].includes(order.payment_status)) return { order };
        order.payment_status = order.payment_status === "Pending" ? own : "Mutual";
      } else if (action === "issue" || action === "handover") {
        authorized(side, action === "issue" ? "buyer" : "seller");
        if (order.fulfillment !== "ready" || !["Mutual", "Paid"].includes(order.payment_status)) fail("Ready handover and payment confirmation required");
        const previous = await Code.findById(order._id).session(session);
        if (action === "issue") {
          if (previous && Date.now() - previous.issued.getTime() < 30000) fail("Wait before requesting another code", 429);
          let code;
          do { code = crypto.randomInt(0, 1000000).toString().padStart(6, "0"); }
          while (previous && codeHash(order, code, config.JWT_SECRET) === previous.hash);
          await Code.updateOne({ _id: order._id }, { hash: codeHash(order, code, config.JWT_SECRET), expires: new Date(Date.now() + 300000), issued: new Date(), attempts: 0 }, { session, upsert: true });
          await record(order, "code_issued", actor, session);
          return { code };
        }
        if (!previous || previous.expires <= new Date() || previous.attempts >= 5) fail("Code expired or unavailable");
        if (!crypto.timingSafeEqual(Buffer.from(previous.hash), Buffer.from(codeHash(order, body.code, config.JWT_SECRET)))) {
          previous.attempts++;
          await previous.save({ session });
          await record(order, "code_rejected", actor, session);
          return { invalid: true };
        }
        await Code.deleteOne({ _id: order._id }, { session });
        const sold = await Product.updateOne({ _id: order.product, allocation: order._id }, { $set: { availability: "sold", approval_status: "Sold" } }, { session });
        if (!sold.modifiedCount) fail("Inventory ownership mismatch");
        order.fulfillment = "handed_over";
        order.reservation = "fulfilled";
        order.order_status = "Completed";
        await require("../models/Commerce").Activity.create([{ user: order.buyer, product: order.product, kind: "purchase" }], { session });
      } else fail("Unknown action", 400);
    }
    await record(order, action, actor, session);
    return { order };
  });
  if (result.invalid) fail("Incorrect handover code", 400);
  return result;
}
module.exports = { reserve, transition, allocate, expire, record, role, tx, fail };
