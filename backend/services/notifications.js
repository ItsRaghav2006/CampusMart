const { randomUUID } = require("node:crypto");
const { Notice } = require("../models/Commerce");
const User = require("../models/User");
const titles = {
  reserved: "Reservation received", confirmed: "Order confirmed", captured: "Payment verified",
  mutual: "Offline payment confirmed by both participants", propose: "New handover time proposed",
  accept: "Handover schedule accepted", reject: "Handover schedule declined",
  Expired: "Reservation expired", Cancelled: "Order cancelled", legacy_cancelled: "Order cancelled",
  handover: "Handover successful and order complete", dispute: "Dispute opened", resolve: "Dispute resolved",
  fulfillment_deadline: "Handover deadline requires review", refund_required: "Payment requires refund review",
  offer: "New price offer", offer_counter: "Counteroffer received", offer_accept: "Offer accepted",
  offer_reject: "Offer declined", listing_approved: "Listing approved", listing_rejected: "Listing rejected"
};
const { template } = require("../templates/emailTemplates");

// Each recipient's durable job shares the unique (user,key) index and commit with their notice.
async function notify(user, event, key, session, context = {}) {
  const { order, thread, product, audience, emailEvent = event } = context;
  const email = titles[emailEvent] ? { status: "pending", attempts: 0, due: new Date(), kind: emailEvent } : undefined;
  await Notice.updateOne({ user, key }, { $setOnInsert: { user, key, event, order, thread, product, audience, email } }, { session, upsert: true });
}

async function deliverOne(config, send, now = new Date()) {
  if (config.MAIL_MODE === "disabled") return false;
  const token = randomUUID();
  const job = await Notice.findOneAndUpdate({ "email.status": { $in: ["pending","retry","processing"] }, "email.due": { $lte: now } },
    { $set: { "email.status":"processing", "email.token":token, "email.due":new Date(+now + 120000) }, $inc: { "email.attempts":1 } },
    { sort: { "email.due":1 }, returnDocument:"after" }).select("+email");
  if (!job) return false;
  const finish = (status, extra = {}) => Notice.updateOne({ _id:job._id, "email.token":token },
    { $set: { "email.status":status, ...extra }, $unset: { "email.token":1 } });
  const user = await User.findById(job.user).select("email emailVerifiedAt offerEmails");
  if (!user?.emailVerifiedAt || (job.event.startsWith("offer") && user.offerEmails === false)) { await finish("skipped"); return true; }
  if (job.email.attempts > config.MAIL_MAX_ATTEMPTS) { await finish("failed"); return true; }
  const path = job.order ? "/commerce?order=" + job.order : job.thread ? "/commerce?thread=" + job.thread + "#messages" : "/product/" + job.product;
  const subject = job.event === "reserved" ? (job.audience === "seller" ? "A buyer reserved your listing" : "Your reservation is confirmed") : titles[job.email.kind];
  const link = new URL(path, config.APP_ORIGIN);
  const detail = job.order ? "Order " + job.order : "Sign in to view this marketplace update.";
  try {
    require("./telemetry").events.inc({ event:"email_attempt" });
    await send({ to:user.email, ...template(subject, link.href, detail), messageId:"<" + job.id + "@" + link.hostname + ">" });
  } catch (error) {
    require("./telemetry").events.inc({ event:"email_failure" });
    const permanent = error.responseCode >= 500 || job.email.attempts >= config.MAIL_MAX_ATTEMPTS;
    await finish(permanent ? "failed" : "retry", { "email.due":new Date(+now + Math.min(3600000, 30000 * 2 ** (job.email.attempts - 1))) });
    return true;
  }
  await finish("sent");
  return true;
}

function startWorker(config, send, log) {
  let active, closing = false;
  async function drain() {
    for (let i = 0; i < 20 && !closing; i++) if (!await deliverOne(config, send)) break;
  }
  const tick = () => {
    if (!active && !closing) active = drain().catch(() => log("error","email_worker_failed")).finally(() => { active = null; });
  };
  const timer = setInterval(tick, 3000);
  timer.unref();
  return async () => { closing = true; clearInterval(timer); await active; };
}
async function wishlistUpdate(product, event, key, session) {
  const watchers = await require("../models/Commerce").Wish.distinct("user",{product}).session(session);
  const recipients = await User.distinct("_id",{ _id:{ $in:watchers }, wishlistNotices:{ $ne:false } }).session(session);
  for (const user of recipients) await notify(user,event,key,session,{product});
}
module.exports = { wishlistUpdate, notify, deliverOne, startWorker, template };
