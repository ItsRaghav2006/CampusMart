const { z } = require("zod");
const Product = require("../models/Product");
const { Activity } = require("../models/Commerce");
const available = { approval_status: "Approved", allocation: null, availability: { $nin: ["reserved","allocated","sold"] } };
const ids = z.array(z.string().regex(/^[a-f0-9]{24}$/)).max(1000);
const weights = { view: 1, wish: 4, offer: 5, accept: 4, purchase: 8 };
const publicText = text => String(text || "").replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi," ").replace(/(?:\+?\d[ ()-]*){10,15}/g," ");

async function call(config, path, body, timeout = 1800) {
  if (!config.DISCOVERY_URL || !config.DISCOVERY_TOKEN) throw new Error("Discovery offline");
  const telemetry = require("./telemetry");
  const stop = telemetry.ai.startTimer({operation:path});
  try {
  const r = await fetch(config.DISCOVERY_URL + path, { method: "POST", redirect: "error", signal: AbortSignal.timeout(timeout),
    headers: { "X-Request-Id":telemetry.context.getStore() || require("node:crypto").randomUUID(), Authorization: "Bearer " + config.DISCOVERY_TOKEN, "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error("Discovery unavailable");
  const result = await r.json();
  const timing = /^onnx;dur=(\d+(?:\.\d+)?)$/.exec(r.headers.get("Server-Timing") || "");
  if (timing) telemetry.inference.observe({operation:path},Number(timing[1])/1000);
  telemetry.aiAvailable.set(1);
  if (path.includes("sync")) telemetry.synced.set({operation:path},Date.now()/1000);
  return result;
  } catch (error) { telemetry.aiAvailable.set(0); throw error; }
  finally { stop(); }
}
async function sync(config) {
  const rows = await Product.find({approval_status:{$in:["Approved","Sold"]}}).select("product_name description category price product_condition approval_status availability +allocation").populate("category","name").lean();
  const docs = rows.map(p => ({ id: String(p._id), title: publicText(p.product_name).slice(0,250), description: publicText(p.description).slice(0,4000),
    category: publicText(p.category?.name).slice(0,120), condition: p.product_condition || "used", price: p.price,
    available:p.approval_status==="Approved" && !p.allocation && (!p.availability || p.availability==="available") }));
  return call(config, "/sync", docs, 120000);
}
function schedule(config, log) {
  if (!config.DISCOVERY_URL) return () => {};
  return require("./scheduler").scheduleTask(() => sync(config),60000,() => log("warn","discovery_sync_failed"));
}
async function ranked(config, endpoint, body) {
  try { return ids.parse(await call(config, endpoint, body, config.DISCOVERY_TIMEOUT_MS)); }
  catch { return null; }
}
async function popular() {
  const counts = await Activity.aggregate([
    { $match: { createdAt: { $gte: new Date(Date.now()-30*86400000) }, product: { $ne: null }, kind: { $in: Object.keys(weights) } } },
    { $group: { _id: { user: "$user", product: "$product" } } }, { $group: { _id: "$_id.product", n: { $sum: 1 } } },
    { $sort: { n:-1, _id:1 } }, { $limit: 1000 }
  ]);
  return Object.fromEntries(counts.map(c => [String(c._id),c.n]));
}
async function preferences(user) {
  if (!user) return { signals:{}, recent:[] };
  const rows = await Activity.find({ user, product: { $ne:null }, createdAt: { $gte:new Date(Date.now()-90*86400000) } })
    .select("product kind createdAt").sort({ createdAt:-1 }).limit(500).lean();
  const signals={}, recent=new Set(), wishes=new Set();
  for (const row of rows) {
    const id=String(row.product);
    if (row.kind==="view") recent.add(id);
    if (["wish","unwish"].includes(row.kind)) {
      if (wishes.has(id)) continue;
      wishes.add(id);
    }
    if (!weights[row.kind] || (!(id in signals) && Object.keys(signals).length>=100)) continue;
    signals[id]=Math.max(signals[id] || 0, weights[row.kind]*2**(-(Date.now()-row.createdAt.getTime())/(30*86400000)));
  }
  return { signals, recent:[...recent] };
}
module.exports = { available, call, ranked, preferences, popular, sync, schedule };
