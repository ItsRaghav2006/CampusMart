const { createHmac, timingSafeEqual } = require("node:crypto");
const { z } = require("zod");
const Order = require("../models/Order");
const { PaymentEvent } = require("../models/Commerce");
const { tx, allocate, expire, record, fail } = require("./commerce");

function signed(data, signature, key) {
  if (!key || typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  return timingSafeEqual(createHmac("sha256", key).update(data).digest(), Buffer.from(signature, "hex"));
}
function razorpay(config) {
  if (!config.RAZORPAY_KEY_ID || !config.RAZORPAY_KEY_SECRET || !config.RAZORPAY_WEBHOOK_SECRET) return null;
  const headers = { Authorization: "Basic " + Buffer.from(config.RAZORPAY_KEY_ID + ":" + config.RAZORPAY_KEY_SECRET).toString("base64"),
    "Content-Type": "application/json" };
  return {
    keyId: config.RAZORPAY_KEY_ID,
    async listPayments(providerOrder) {
      const response = await fetch("https://api.razorpay.com/v1/orders/" + encodeURIComponent(providerOrder) + "/payments",
        { headers, signal: AbortSignal.timeout(8000) });
      if (!response.ok) fail("Sandbox payment lookup unavailable", 502);
      return (await response.json()).items;
    },
    async create(order) {
      const response = await fetch("https://api.razorpay.com/v1/orders", { method: "POST", headers, signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ amount: order.totalMinor, currency: "INR", receipt: order.id }) });
      if (!response.ok) fail("Sandbox provider unavailable", 502);
      const data = await response.json();
      if (!/^order_[a-zA-Z0-9]+$/.test(data.id) || data.amount !== order.totalMinor || data.currency !== "INR") fail("Invalid provider order", 502);
      return data.id;
    }
  };
}
async function begin(req) {
  const { config, provider } = req.app.locals;
  if (!provider) fail("Razorpay test credentials are required", 503);
  await expire({ _id: req.params.orderId });
  const filter = { _id: req.params.orderId, buyer: req.user._id, reservation: "held", expiresAt: { $gt: new Date() },
    method: { $in: [null, "razorpay"] }, paymentId: null };
  let order = await Order.findOneAndUpdate(filter, { method: "razorpay" }, { returnDocument: "after" });
  if (!order) fail("Active buyer reservation required");
  if (!order.providerOrder) {
    const id = await provider.create(order);
    await Order.updateOne({ ...filter, expiresAt: { $gt: new Date() }, providerOrder: null }, { providerOrder: id });
    order = await Order.findOne({ ...filter, expiresAt: { $gt: new Date() } });
    if (!order?.providerOrder) fail("Checkout expired");
  }
  return { key: config.RAZORPAY_KEY_ID, order_id: order.providerOrder, amount: order.totalMinor, currency: "INR" };
}
async function verifyCheckout(req) {
  const order = await Order.findOne({ _id: req.params.orderId, buyer: req.user._id });
  const body = req.body;
  if (!order?.providerOrder || order.providerOrder !== body.razorpay_order_id ||
    !signed(order.providerOrder + "|" + body.razorpay_payment_id, body.razorpay_signature, req.app.locals.config.RAZORPAY_KEY_SECRET)) fail("Invalid checkout signature", 400);
  return { message: "Checkout signature verified. Awaiting capture confirmation." };
}

const envelope = z.object({ event: z.string(), payload: z.object({
  payment: z.object({ entity: z.object({ id: z.string().min(1), order_id: z.string().min(1), amount: z.number().int(), currency: z.string(), status: z.string() }) }).optional(),
  refund: z.object({ entity: z.object({ id: z.string().min(1), payment_id: z.string(), amount: z.number().int().positive(), currency: z.string(), status: z.string() }) }).optional()
}) });
async function webhook(req, res) {
  const config = req.app.locals.config;
  if (!Buffer.isBuffer(req.body) || !signed(req.body, req.get("x-razorpay-signature"), config.RAZORPAY_WEBHOOK_SECRET)) fail("Invalid webhook signature", 400);
  let raw;
  try { raw = JSON.parse(req.body.toString()); } catch { fail("Invalid webhook JSON", 400); }
  const parsed = envelope.safeParse(raw);
  if (!parsed.success) fail("Invalid webhook", 400);
  const { event, payload } = parsed.data;
  if (!["payment.captured", "payment.failed", "refund.processed"].includes(event)) return res.sendStatus(204);
  const eventId = req.get("x-razorpay-event-id");
  if (!eventId || eventId.length > 160) fail("Event identifier required", 400);
  await processEvent(config, event, payload, eventId);
  res.sendStatus(204);
}
async function reconcile(req) {
  const { provider, config } = req.app.locals;
  if (!provider?.listPayments) fail("Sandbox payment lookup unavailable", 503);
  const order = await Order.findById(req.params.orderId);
  if (!order?.providerOrder) fail("No associated provider order");
  const items = await provider.listPayments(order.providerOrder);
  if (!Array.isArray(items)) fail("Invalid provider response", 502);
  for (const item of items) {
    if (!["captured", "failed"].includes(item.status)) continue;
    const event = "payment." + item.status;
    const result = envelope.safeParse({ event, payload: { payment: { entity: item } } });
    if (!result.success || item.order_id !== order.providerOrder) fail("Provider order association mismatch", 502);
    await processEvent(config, event, result.data.payload, "lookup/" + event + "/" + item.id);
  }
  return Order.findById(order._id);
}
async function processEvent(config, event, payload, eventId) {
  const refund = event === "refund.processed";
  const entity = refund ? payload.refund?.entity : payload.payment?.entity;
  if (!entity) fail("Missing payment entity", 400);
  const lookup = refund ? { paymentId: entity.payment_id } : { providerOrder: entity.order_id };
  const stored = await Order.findOne(lookup);
  if (!stored) fail("Payment association pending", 503);
  await expire({ _id: stored._id });
  try {
    await tx(async session => {
      if (await PaymentEvent.exists({ _id: eventId }).session(session)) return;
      const order = await Order.findById(stored._id).session(session);
      let outcome = "ignored";
      if (event === "payment.captured" && entity.status === "captured") {
        if (!order.paymentId) {
          order.paymentId = entity.id;
          order.capturedMinor = entity.amount;
          order.capturedCurrency = entity.currency;
          if (order.reservation === "held" && order.expiresAt > new Date() && entity.amount === order.totalMinor && entity.currency === "INR") {
            order.payment_status = "Paid";
            await allocate(order, null, config, session);
            outcome = "captured";
          } else {
            order.payment_status = "RefundRequired";
            outcome = "refund_required";
          }
        } else if (order.paymentId !== entity.id) outcome = "extra_capture_review";
      } else if (event === "payment.failed" && entity.status === "failed" && !order.paymentId && order.payment_status === "Pending") {
        order.payment_status = "Failed";
        outcome = "attempt_failed";
      } else if (refund && entity.status === "processed" && order.payment_status !== "Refunded" &&
        !order.refunds.some(item => item.providerId === entity.id)) {
        if (entity.currency === order.capturedCurrency) order.refunds.push({ providerId: entity.id, minor: entity.amount });
        const full = order.refunds.reduce((sum, item) => sum + item.minor, 0) === order.capturedMinor;
        order.payment_status = full ? "Refunded" : "RefundRequired";
        outcome = full ? "refund_processed" : "partial_refund_review";
      }
      await PaymentEvent.create([{ _id: eventId, order: order._id, payment: refund ? entity.payment_id : entity.id, kind: event, outcome }], { session });
      if (outcome !== "ignored") await record(order, outcome, null, session);
    });
  } catch (error) {
    if (error.code !== 11000 || !await PaymentEvent.exists({ _id: eventId })) throw error;
  }
}
module.exports = { razorpay, begin, verifyCheckout, reconcile, webhook };
