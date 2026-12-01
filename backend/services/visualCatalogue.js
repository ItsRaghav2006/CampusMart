const path = require("node:path");
const { readFile, stat } = require("node:fs/promises");
const { z } = require("zod");
const Product = require("../models/Product");
const { newName, legacyName, normalize, MAX_UPLOAD } = require("./images");
const { available, call } = require("./discovery");
const { ApiError } = require("../middleware/errors");

function filename(relative) {
  if (typeof relative !== "string" || !relative.startsWith("uploads/"))
    return null;
  const name = relative.slice(8);
  return newName.test(name) || legacyName.test(name) ? name : null;
}
async function imageBytes(config, relative) {
  const name = filename(relative);
  if (!name) return null;
  const file = path.join(config.UPLOAD_DIR, name);
  if ((await stat(file)).size > MAX_UPLOAD) return null;
  return normalize(await readFile(file));
}
async function syncImages(config, log) {
  const products = await Product.find({
    ...available,
    image: { $type: "string" },
  })
    .select("image price category")
    .lean();
  const entries = products
    .filter((p) => filename(p.image))
    .map((p) => ({
      id: String(p._id),
      image: p.image,
      category: String(p.category),
      price: p.price,
    }));
  const needed = new Set(await call(config, "/vision/manifest", entries, 6000));
  for (const entry of entries) {
    if (!needed.has(entry.id)) continue;
    try {
      const bytes = await imageBytes(config, entry.image);
      if (bytes)
        await call(
          config,
          "/vision/item",
          { entry, data: bytes.toString("base64") },
          6000,
        );
    } catch {
      log("warn", "visual_item_index_failed");
    }
  }
}
async function visualSearch(config, buffer, filters) {
  const bytes = await normalize(buffer);
  let hits;
  try {
    hits = z
      .array(
        z.object({
          id: z.string().regex(/^[a-f0-9]{24}$/),
          image: z.string().max(100),
        }),
      )
      .max(100)
      .parse(
        await call(
          config,
          "/vision/query",
          {
            data: bytes.toString("base64"),
            category: filters.category || "",
            max_price: filters.max ?? 1e10,
          },
          5000,
        ),
      );
  } catch {
    throw new ApiError(
      503,
      "VISION_UNAVAILABLE",
      "Visual search is unavailable. Try text discovery.",
    );
  }
  const rows = await Product.find({
    ...available,
    _id: { $in: hits.map((h) => h.id) },
    price: { $lte: filters.max ?? 1e10 },
    ...(filters.category && { category: filters.category }),
  })
    .select("product_name price image product_condition")
    .lean();
  return hits
    .map((h) => rows.find((r) => String(r._id) === h.id && r.image === h.image))
    .filter(Boolean)
    .slice(0, 24);
}
function scheduleImages(config, log) {
  if (!config.VISUAL_SEARCH || !config.DISCOVERY_URL) return () => {};
  let busy = false;
  async function tick() {
    if (busy) return;
    busy = true;
    try {
      await syncImages(config, log);
    } catch {
      log("warn", "visual_sync_failed");
    } finally {
      busy = false;
    }
  }
  void tick();
  const timer = setInterval(tick, 60000);
  timer.unref();
  return () => clearInterval(timer);
}
module.exports = { syncImages, visualSearch, imageBytes, scheduleImages };
