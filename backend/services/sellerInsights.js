const Product = require("../models/Product");
const Order = require("../models/Order");
const mongoose = require("mongoose");
const { Activity, Offer } = require("../models/Commerce");
const { available, call } = require("./discovery");
const { imageBytes } = require("./visualCatalogue");
const { estimate, overlap } = require("./marketIntelligence");
const schema = new mongoose.Schema(
  {
    _id: String,
    product: mongoose.Schema.Types.ObjectId,
    type: String,
    evidence: String,
    related: [mongoose.Schema.Types.ObjectId],
    priority: String,
    status: { type: String, default: "open" },
    notes: String,
    reviewer: mongoose.Schema.Types.ObjectId,
  },
  { timestamps: true },
);
const Signal = mongoose.model("ListingReviewSignal", schema);
async function scan(config, after) {
  let imageChecksSkipped = 0;
  const rows = await Product.find({
    approval_status: { $in: ["Approved", "Pending"] },
    ...(after && { _id: { $gt: after } }),
  })
    .sort({ _id: 1 })
    .limit(25)
    .lean();
  for (const row of rows) {
    const peers = await Product.find({
      category: row.category,
      _id: { $ne: row._id },
      approval_status: { $in: ["Approved", "Pending"] },
    })
      .sort({ createdAt: -1 })
      .limit(200)
      .select(
        "product_name description price approval_status product_condition",
      )
      .lean();
    async function flag(type, evidence, related, priority) {
      const key = [type, String(row._id), ...related.map(String).sort()].join(
        "/",
      );
      await Signal.updateOne(
        { _id: key },
        {
          $setOnInsert: {
            product: row._id,
            type,
            evidence,
            related,
            priority,
            status: "open",
          },
        },
        { upsert: true },
      );
    }
    const duplicates = peers.filter(
      (p) =>
        row.description?.length >= 40 &&
        overlap(row.description, p.description || "") >=
          config.TRUST_DUPLICATE_THRESHOLD,
    );
    if (duplicates.length)
      await flag(
        "similar_description",
        "Substantial shared description vocabulary within the category.",
        duplicates.slice(0, 5).map((p) => p._id),
        "normal",
      );
    if (config.VISUAL_SEARCH && row.image) {
      try {
        const bytes = await imageBytes(config, row.image);
        if (bytes) {
          const hits = await call(
            config,
            "/vision/query",
            { data: bytes.toString("base64"), category: String(row.category) },
            5000,
          );
          const matches = hits
            .filter(
              (h) =>
                h.id !== String(row._id) &&
                /^[a-f0-9]{24}$/.test(h.id) &&
                h.score >= config.TRUST_IMAGE_THRESHOLD,
            )
            .slice(0, 5);
          const live = await Product.find({
            ...available,
            category: row.category,
            _id: { $in: matches.map((h) => h.id) },
          })
            .select("image")
            .lean();
          const related = live
            .filter((p) =>
              matches.some(
                (h) => h.id === String(p._id) && h.image === p.image,
              ),
            )
            .map((p) => p._id);
          if (related.length)
            await flag(
              "similar_image",
              "Highly similar image embeddings. Inspect both images and context.",
              related,
              "normal",
            );
        }
      } catch {
        imageChecksSkipped++;
      }
    }
    const comps = peers.filter(
      (p) =>
        p.approval_status === "Approved" &&
        p.product_condition === row.product_condition &&
        overlap(row.product_name, p.product_name) >= 0.2,
    );
    const { range } = estimate(comps);
    if (
      range &&
      (row.price > config.TRUST_PRICE_FACTOR * range.median ||
        row.price < range.median / config.TRUST_PRICE_FACTOR)
    ) {
      await flag(
        "asking_price_outlier",
        "Asking price ₹" +
          row.price +
          "; comparable median ₹" +
          range.median +
          " from " +
          comps.length +
          " listings.",
        comps.slice(0, 5).map((p) => p._id),
        "elevated",
      );
    }
  }
  return {
    scanned: rows.length,
    imageChecksSkipped,
    next: rows.length === 25 ? String(rows.at(-1)._id) : null,
  };
}
const zero = () => ({
  views: 0,
  wishes: 0,
  unwishes: 0,
  offers: 0,
  confirmed: 0,
  completed: 0,
  cancelled: 0,
  valueMinor: 0,
});
async function analytics(seller, days) {
  const end = new Date(),
    start = new Date(end.getTime() - days * 86400000);
  const products = await Product.find({ seller }).select("product_name").lean(),
    ids = products.map((p) => p._id);
  const byListing = new Map(
    products.map((p) => [
      String(p._id),
      { id: p._id, title: p.product_name, ...zero() },
    ]),
  );
  const trends = {},
    totals = zero();
  const group = {
    _id: {
      product: "$product",
      day: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
    },
    n: { $sum: 1 },
  };
  const period = { $gte: start, $lte: end };
  const [active, events, offers, orders] = await Promise.all([
    Product.countDocuments({ ...available, seller }),
    Activity.aggregate([
      {
        $match: {
          product: { $in: ids },
          kind: { $in: ["view", "wish", "unwish"] },
          createdAt: period,
        },
      },
      { $group: { ...group, _id: { ...group._id, kind: "$kind" } } },
    ]),
    Offer.aggregate([
      { $match: { seller, createdAt: period } },
      { $group: group },
    ]),
    Order.aggregate([
      { $match: { seller, "history.at": period } },
      { $unwind: "$history" },
      {
        $match: {
          "history.at": period,
          "history.event": { $in: ["confirmed", "handover", "Cancelled"] },
        },
      },
      {
        $group: {
          _id: {
            product: "$product",
            kind: "$history.event",
            day: { $dateToString: { format: "%Y-%m-%d", date: "$history.at" } },
          },
          n: { $sum: 1 },
          value: { $sum: "$totalMinor" },
        },
      },
    ]),
  ]);
  function count(row, key, n) {
    const date = row._id.day,
      id = String(row._id.product);
    trends[date] ??= zero();
    if (!byListing.has(id))
      byListing.set(id, { id, title: "Removed listing", ...zero() });
    for (const obj of [totals, trends[date], byListing.get(id)]) obj[key] += n;
  }
  for (const r of events)
    count(
      r,
      { view: "views", wish: "wishes", unwish: "unwishes" }[r._id.kind],
      r.n,
    );
  for (const r of offers) count(r, "offers", r.n);
  for (const r of orders) {
    count(
      r,
      { confirmed: "confirmed", handover: "completed", Cancelled: "cancelled" }[
        r._id.kind
      ],
      r.n,
    );
    if (r._id.kind === "handover") count(r, "valueMinor", r.value);
  }
  return {
    start,
    end,
    active,
    ...totals,
    completedPerView: totals.views ? totals.completed / totals.views : null,
    listings: [...byListing.values()],
    trends: Object.entries(trends)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([day, values]) => ({ day, ...values })),
  };
}
module.exports = { analytics, scan, Signal };
