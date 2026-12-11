const { z } = require("zod");
const Product = require("../models/Product");
const Category = require("../models/Category");
const { available } = require("./discovery");
const {
  searchProducts,
  recommendations,
} = require("../routes/discoveryRoutes");
const id = z.string().regex(/^[a-f0-9]{24}$/i);
const toolNames = [
  "search",
  "details",
  "compare",
  "similar",
  "personal",
  "total",
];
const context = z.strictObject({
  q: z.string().max(100).optional(),
  max: z.number().nonnegative().max(1e10).optional(),
  category: id.optional(),
  condition: z.enum(["new", "used"]).optional(),
  sort: z.enum(["relevance", "low"]).optional(),
  ids: z
    .array(id)
    .max(8)
    .transform((ids) => [...new Set(ids)])
    .default([]),
});
const ask = z.strictObject({
  message: z.string().trim().min(1).max(400),
  context: context.optional(),
});
const draftInput = z.strictObject({
  title: z.string().trim().max(120),
  description: z.string().trim().max(1500),
  category: id.optional(),
  condition: z.enum(["new", "used"]).optional(),
});
const cards = "product_name price product_condition category";
async function choose(config, instruction, choices) {
  if (!config.LOCAL_LLM_MODEL || !config.LOCAL_LLM_URL) return null;
  try {
    const r = await fetch(config.LOCAL_LLM_URL + "/api/chat", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(3000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.LOCAL_LLM_MODEL,
        stream: false,
        format: {
          type: "object",
          properties: { choice: { type: "string", enum: choices } },
          required: ["choice"],
        },
        messages: [
          {
            role: "system",
            content:
              "Select exactly one permitted choice. Return JSON with choice only.",
          },
          { role: "user", content: instruction },
        ],
        options: { temperature: 0, num_predict: 48 },
      }),
    });
    if (!r.ok) return null;
    const value = JSON.parse((await r.json()).message.content);
    return z.strictObject({ choice: z.enum(choices) }).parse(value).choice;
  } catch {
    return null;
  }
}
function intent(message) {
  if (
    /\b(pay|checkout|cancel|purchase|buy it|buy this|place an order|submit an offer)\b/i.test(
      message,
    )
  )
    return "unsupported";
  if (/\b(total|basket|altogether)\b/i.test(message)) return "total";
  if (/\bcompare\b/i.test(message)) return "compare";
  if (/\b(alternative|similar|alternatives)\b/i.test(message)) return "similar";
  if (/\b(detail|details|tell me more)\b/i.test(message)) return "details";
  if (/\b(interests|personalized|recommend for me)\b/i.test(message))
    return "personal";
  return "search";
}
function matchCategory(text, categories) {
  return [...categories]
    .sort((a, b) => b.name.length - a.name.length)
    .find((c) => {
      const singular = c.name.toLowerCase().replace(/s$/, "");
      return new RegExp("\\b" + RegExp.escape(singular) + "s?\\b", "i").test(
        text,
      );
    });
}
const academicSubjects = [
  /\b(?:OS|operating systems?)\b/i,
  /\b(?:DBMS|database management systems?)\b/i,
  /\b(?:CN|computer networks?|computer networking)\b/i,
  /\b(?:DSA|data structures?(?: and algorithms?)?)\b/i
];
function constraints(message, prior, categories) {
  const budget =
    /\b(?:under|below|within|up to|max(?:imum)?|budget(?: of)?)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)/i.exec(
      message,
    );
  const exclusive = budget && /^(under|below)/i.test(budget[0]);
  const max = budget
    ? Math.max(
        0,
        Math.min(
          1e10,
          Number(budget[1].replaceAll(",", "")) - (exclusive ? 0.01 : 0),
        ),
      )
    : prior.max;
  const matched = matchCategory(message, categories);
  const category = /^(?:books?|textbooks?)$/i.test(matched?.name || "") && academicSubjects.some(pattern=>pattern.test(message)) ? undefined : matched;
  const condition =
    /\b(new|used)\b/i.exec(message)?.[1]?.toLowerCase() || prior.condition;
  const cleaned = message
    .replace(budget?.[0] || /\b\B/, "")
    .replace(
      /\b(find|show|suggest|compare|two|me|please|a|an|only|within|budget|affordable|cheaper|new|used|in good condition|instead|under|those|these|them)\b/gi,
      " ",
    )
    .replace(/[?.!,]/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  return {
    q: (cleaned || prior.q || "").slice(0, 100),
    max,
    category: category ? String(category._id) : prior.category,
    condition,
    sort: /affordable|cheap/i.test(message) ? "low" : prior.sort,
    ids: prior.ids || [],
  };
}
async function runTool(action, ctx, config, user) {
  const args = context.parse(ctx);
  const eligible = {
    ...available,
    ...(args.category && { category: args.category }),
    ...(args.condition && { product_condition: args.condition }),
    ...(args.max !== undefined && { price: { $lte: args.max } }),
  };
  const search = async () => {
    const subject = academicSubjects.find(pattern => pattern.test(args.q));
    if (subject) {
      const filters = {...eligible, $or: [{product_name: subject}, {description: subject}]};
      if (/\b(?:textbooks?|books?)\b/i.test(args.q)) {
        const categories = await Category.find({name:/book/i}).distinct("_id");
        filters.$and = [{$or: [{category: {$in:categories}}, {product_name:/\b(?:textbooks?|books?)\b/i}]}];
      }
      return Product.find(filters).select(cards + " image").sort(args.sort === "low" ? {price:1} : {_id:-1}).limit(8).lean();
    }
    const candidates = (
      await searchProducts(config, {
        q: args.q,
        category: args.category,
        condition: args.condition,
        max: args.max,
        sort: args.sort,
      })
    ).items;
    const keywords = (args.q.toLowerCase().match(/[a-z0-9]+/g) || [])
      .filter(word=>!["any","related","to","some","for","looking","want","need","i","please"].includes(word))
      .map(word=>word.replace(/s$/,""));
    if (!keywords.length) return candidates;
    const evidence = await Product.find({...eligible,_id:{$in:candidates.map(p=>p._id)}})
      .select("product_name description category").populate("category","name").lean();
    const matches = new Set(evidence.filter(p=>{
      const words = new Set(([p.product_name,p.description,p.category?.name].join(" ").toLowerCase().match(/[a-z0-9]+/g)||[]).map(word=>word.replace(/s$/,"")));
      return keywords.every(word=>words.has(word));
    }).map(p=>String(p._id)));
    return candidates.filter(p=>matches.has(String(p._id)));
  };
  const selected = async () => {
    const live = await Product.find({ ...eligible, _id: { $in: args.ids } })
      .select(cards)
      .lean();
    return args.ids
      .map((i) => live.find((d) => String(d._id) === i))
      .filter(Boolean);
  };
  const registry = {
    search,
    details: async () => (await selected()).slice(0, 1),
    total: selected,
    compare: async () =>
      (args.ids.length ? await selected() : await search()).slice(0, 2),
    personal: async () => {
      const { items } = await recommendations(config, user, {
        surface: "personal",
      });
      return Product.find({
        ...eligible,
        _id: { $in: items.map((p) => p._id) },
      })
        .select(cards)
        .lean()
        .then((rows) =>
          items
            .map((p) => rows.find((d) => String(d._id) === String(p._id)))
            .filter(Boolean),
        );
    },
    similar: async () => {
      const anchor = await Product.findOne({
        _id: args.ids[0],
        approval_status: { $in: ["Sold", "Approved"] },
      })
        .select("product_name category")
        .lean();
      if (!anchor) return [];
      const filter = {
        category: args.category || String(anchor.category),
        max: args.max,
        condition: args.condition,
      };
      const others = (rows) =>
        rows.filter((p) => String(p._id) !== String(anchor._id));
      const hits = others(
        (
          await searchProducts(config, {
            ...filter,
            q: anchor.product_name.slice(0, 100),
          })
        ).items,
      );
      return hits.length
        ? hits
        : others((await searchProducts(config, { ...filter, q: "" })).items);
    },
  };
  return registry[z.enum(toolNames).parse(action)]();
}
async function assistant(config, user, body) {
  let action = intent(body.message);
  if (action === "unsupported")
    return {
      mode: "deterministic",
      action,
      items: [],
      message: "I can search, compare and total available listings.",
      context: body.context || { ids: [] },
    };
  const prediction =
    action === "search" ? await choose(config, body.message, toolNames) : null;
  if (prediction && action === "search") action = prediction;
  const ctx = constraints(
    body.message,
    body.context || {},
    await Category.find().select("name").lean(),
  );
  const items = (await runTool(action, ctx, config, user)).slice(0, 8);
  const totalMinor = items.reduce(
    (sum, d) => sum + Math.round(100 * d.price),
    0,
  );
  const partial = action === "total" && items.length !== ctx.ids.length;
  return {
    action,
    mode: prediction ? "local-llm-assisted" : "deterministic",
    items,
    context: {
      ...ctx,
      q: action === "search" || !body.context?.q ? ctx.q : body.context.q,
      ids: items.map((d) => String(d._id)),
    },
    message: !items.length
      ? "No eligible listings found. Try a different search or budget."
      : action === "total"
        ? (partial
            ? "Some selections are unavailable. Available subtotal"
            : "Selected listing subtotal") +
          " ₹" +
          (totalMinor / 100).toFixed(2) +
          " before delivery."
        : action === "compare"
          ? "Compare the recorded asking prices and seller-reported conditions. Other specifications require seller confirmation."
          : "Available listings matching your request. Condition details require seller confirmation.",
  };
}
const terms = (text) =>
  new Set(
    (text.toLowerCase().match(/[a-z0-9]+/g) || []).filter(
      (w) =>
        w.length > 2 &&
        ![
          "with",
          "the",
          "and",
          "for",
          "used",
          "new",
          "sale",
          "campus",
        ].includes(w),
    ),
  );
function overlap(a, b) {
  const x = terms(a),
    y = terms(b);
  return (
    [...x].filter((w) => y.has(w)).length /
    Math.max(1, new Set([...x, ...y]).size)
  );
}
function estimate(rows) {
  const prices = rows.map((p) => p.price).sort((a, b) => a - b);
  const quantile = (f) => {
    const at = (prices.length - 1) * f,
      i = Math.floor(at);
    return (
      Math.round(
        (prices[i] + (prices[Math.ceil(at)] - prices[i]) * (at - i)) * 100,
      ) / 100
    );
  };
  return {
    sampleSize: prices.length,
    comparable: rows,
    range:
      prices.length >= 3
        ? { low: quantile(0.25), median: quantile(0.5), high: quantile(0.75) }
        : null,
    evidence:
      prices.length < 3
        ? "insufficient"
        : prices.length < 7
          ? "limited"
          : "moderate",
  };
}
async function comparable(config, args) {
  if (!args.category || !args.title) return estimate([]);
  const { items } = await searchProducts(config, {
    q: args.title.slice(0, 100),
    category: args.category,
    condition: args.condition,
  });
  return estimate(
    items.filter(
      (p) =>
        String(p._id) !== args.exclude &&
        overlap(args.title, p.product_name) >= 0.2,
    ),
  );
}
async function draft(config, body) {
  const cats = await Category.find().select("name").lean();
  const input = [body.title, body.description].filter(Boolean).join(" ");
  const inferred = matchCategory(input, cats);
  const choice =
    cats.length && !body.category
      ? await choose(
          config,
          input,
          cats.map((c) => c.name),
        )
      : null;
  const category =
    body.category ||
    String((cats.find((c) => c.name === choice) || inferred)?._id || "");
  const title =
    body.title || body.description.split(/[.!?\n]/)[0].slice(0, 100);
  const missing = [
    !body.title && "Product name",
    !body.description && "Description",
    !body.condition && "Condition",
    !category && "Category",
  ].filter(Boolean);
  return {
    mode: choice ? "local-llm-assisted" : "deterministic",
    title,
    category,
    description: [
      body.description,
      body.condition && "Seller-reported condition: " + body.condition,
    ]
      .filter(Boolean)
      .join("\n"),
    checklist: [
      "Check function",
      "Describe visible wear",
      "Confirm included accessories",
    ],
    attributes: [...terms(input)].slice(0, 8),
    missing,
    score: 100 - 25 * missing.length,
  };
}
module.exports = {
  ask,
  draftInput,
  assistant,
  runTool,
  intent,
  estimate,
  overlap,
  comparable,
  draft,
  choose,
  id,
};
