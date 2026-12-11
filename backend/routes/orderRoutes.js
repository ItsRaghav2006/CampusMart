const router = require("express").Router();
const adminOnly = require("../middleware/adminMiddleware");
const controller = require("../controllers/orderController");
const protect = require("../middleware/authMiddleware");
const { validate, params } = require("../validation/schemas");
const { ApiError } = require("../middleware/errors");

const { z } = require("zod");
const commerce = require("../services/commerce");
const { Location, Notice } = require("../models/Commerce");
const id = z.string().regex(/^[a-f0-9]{24}$/i);
const reserveBody = z.strictObject({ requestKey: z.uuid().optional(), delivery: z.enum(["pickup", "delivery"]).optional(), offer: id.optional() });
const empty = z.strictObject({});
const payments = require("../services/payments");
router.post("/reconcile/:orderId", protect, adminOnly, validate({ params: params("orderId") }),
  async (req, res) => res.json(await payments.reconcile(req)));
router.post("/sandbox/:orderId", protect, protect.verifiedCampus, validate({ params: params("orderId") }),
  async (req, res) => res.json(await payments.begin(req)));
router.post("/signature/:orderId", protect, protect.verifiedCampus, validate({ params: params("orderId"),
  body: z.strictObject({ razorpay_order_id: z.string().max(100), razorpay_payment_id: z.string().max(100), razorpay_signature: z.string().length(64) }) }),
  async (req, res) => res.json(await payments.verifyCheckout(req)));
const actions = {
  confirm: z.strictObject({ method: z.enum(["cash", "upi"]) }),
  propose: z.strictObject({ time: z.iso.datetime().transform(value => new Date(value)), location: id }),
  accept: empty, reject: empty, ready: empty, missed: empty, offline: empty, issue: empty,
  handover: z.strictObject({ code: z.string().regex(/^\d{6}$/) }),
  dispute: z.strictObject({ reason: z.enum(["condition", "payment", "handover", "missed_pickup", "unavailable"]), description: z.string().trim().min(1).max(1000) }),
  resolve: z.strictObject({ notes: z.string().trim().min(1).max(1000) })
};
for (const [action, body] of Object.entries(actions)) {
  router.post("/" + action + "/:orderId", protect, action === "resolve" ? adminOnly : protect.verifiedCampus,
    validate({ params: params("orderId"), body }), async (req, res) => res.json(await commerce.transition(req, action)));
}
const location = z.strictObject({ campus: z.string().trim().min(1).max(80), name: z.string().trim().min(1).max(100),
  description: z.string().max(250).optional(), hours: z.string().max(80).optional(), active: z.boolean().optional() });
router.get("/payment-review", protect, adminOnly, validate(), async (req, res) => res.json(await require("../models/Commerce").PaymentEvent.find({
  outcome: { $in: ["extra_capture_review", "refund_required", "refund_processed", "partial_refund_review"] }
}).sort({ createdAt: -1 }).limit(100)));
router.get("/locations/admin/all", protect, adminOnly, validate(), async (req, res) => res.json(await Location.find().sort({ campus: 1, name: 1 })));
router.get("/locations", protect, validate(), async (req, res) => res.json(await Location.find({ active: true }).sort({ campus: 1, name: 1 })));
router.post("/locations/new", protect, adminOnly, validate({ body: location }), async (req, res) => res.status(201).json(await Location.create(req.body)));
router.put("/locations/:id", protect, adminOnly, validate({ params: params(), body: location.partial() }), async (req, res) => {
  const result = await Location.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: "after" });
  if (!result) commerce.fail("Location not found", 404);
  res.json(result);
});
const preferences = user => ({ offerEmails:user.offerEmails !== false, wishlistNotices:user.wishlistNotices !== false });
router.get("/notification-preferences", protect, validate(), (req,res) => res.json(preferences(req.user)));
router.put("/notification-preferences", protect, validate({ body:z.strictObject({ offerEmails:z.boolean(), wishlistNotices:z.boolean() }) }), async (req,res) => {
  await require("../models/User").updateOne({ _id:req.user._id }, { $set:req.body });
  res.json(req.body);
});
router.get("/notifications/count", protect, validate(), async (req,res) => res.json({ unread:await Notice.countDocuments({user:req.user._id,read:false}) }));
router.get("/notifications", protect, validate({ query: z.strictObject({ before: id.optional() }) }), async (req, res) => {
  const filter = { user: req.user._id };
  const items = await Notice.find({ ...filter, ...(req.query.before && { _id: { $lt: req.query.before } }) }).sort({ _id: -1 }).limit(30);
  res.json({ items, unread: await Notice.countDocuments({ ...filter, read: false }) });
});
router.put("/notifications/read-all", protect, validate(), async (req, res) => {
  await Notice.updateMany({ user: req.user._id, read: false }, { read: true });
  res.sendStatus(204);
});
router.put("/notifications/:id", protect, validate({ params: params() }), async (req, res) => {
  if (!(await Notice.updateOne({ _id: req.params.id, user: req.user._id }, { read: true })).matchedCount) commerce.fail("Notification not found", 404);
  res.sendStatus(204);
});

router.post("/:productId", protect, protect.verifiedStudent, validate({ params: params("productId"), body: reserveBody }), controller.placeOrder);
router.get("/my-orders", protect, validate(), controller.getMyOrders);
router.get("/seller-orders", protect, validate(), controller.getSellerOrders);
router.put("/pay/:orderId", protect, validate({ params: params("orderId") }), () => {
  throw new ApiError(403, "PAYMENT_DISABLED", "Payment confirmation is unavailable");
});
router.put("/cancel/:orderId", protect, validate({ params: params("orderId"),
  body: z.strictObject({ reason: z.enum(["changed_plans", "unavailable", "missed_pickup", "condition", "payment", "handover"]).optional() }) }), controller.cancelOrder);
router.get("/admin/all", protect, adminOnly, validate(), controller.getAllOrdersAdmin);
module.exports = router;
