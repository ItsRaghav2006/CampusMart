const router = require("express").Router();
const { rateLimit } = require("express-rate-limit");
const { z } = require("zod");
const protect = require("../middleware/authMiddleware");
const admin = require("../middleware/adminMiddleware");
const { validate } = require("../validation/schemas");
const upload = require("../middleware/uploadMiddleware");
const { ApiError } = require("../middleware/errors");
const {
  assistant,
  ask,
  draft,
  draftInput,
  comparable,
  id,
} = require("../services/marketIntelligence");
const { analytics, scan, Signal } = require("../services/sellerInsights");
const { visualSearch } = require("../services/visualCatalogue");
router.use(protect, protect.verifiedCampus, (req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
router.use(
  rateLimit({ windowMs: 60000, limit: 40, keyGenerator: (req) => req.user.id }),
);
router.post("/assistant", validate({ body: ask }), async (req, res) =>
  res.json(await assistant(req.app.locals.config, req.user._id, req.body)),
);
router.post(
  "/draft",
  protect.verifiedStudent,
  validate({ body: draftInput }),
  async (req, res) => res.json(await draft(req.app.locals.config, req.body)),
);
router.post(
  "/price",
  validate({
    body: z.strictObject({
      title: z.string().trim().min(1).max(120),
      category: id,
      condition: z.enum(["new", "used"]).optional(),
      exclude: id.optional(),
    }),
  }),
  async (req, res) =>
    res.json(await comparable(req.app.locals.config, req.body)),
);
router.post(
  "/visual",
  upload.single("image"),
  validate({
    body: z.strictObject({
      category: id.optional(),
      max: z.coerce.number().min(0).max(1e10).optional(),
    }),
  }),
  async (req, res) => {
    if (!req.file)
      throw new ApiError(400, "IMAGE_REQUIRED", "Choose a product image");
    if (!req.app.locals.config.VISUAL_SEARCH)
      throw new ApiError(
        503,
        "VISUAL_DISABLED",
        "Visual search is disabled on this server",
      );
    res.json({
      items: await visualSearch(
        req.app.locals.config,
        req.file.buffer,
        req.body,
      ),
    });
  },
);
router.get(
  "/analytics",
  protect.verifiedStudent,
  validate({
    query: z.strictObject({
      days: z.coerce.number().int().min(1).max(90).default(30),
    }),
  }),
  async (req, res) =>
    res.json(await analytics(req.user._id, req.input.query.days)),
);
router.post(
  "/trust/scan",
  admin,
  validate({ body: z.strictObject({ after: id.optional() }) }),
  async (req, res) =>
    res.json(await scan(req.app.locals.config, req.body.after)),
);
router.get(
  "/trust",
  admin,
  validate({
    query: z.strictObject({
      status: z.enum(["open", "resolved"]).default("open"),
      page: z.coerce.number().int().min(1).max(10000).default(1),
    }),
  }),
  async (req, res) =>
    res.json(
      await Signal.find({ status: req.input.query.status })
        .sort({ createdAt: -1, _id: 1 })
        .skip(25 * (req.input.query.page - 1))
        .limit(25),
    ),
);
router.post(
  "/trust/resolve",
  admin,
  validate({
    body: z.strictObject({
      key: z.string().max(300),
      notes: z.string().trim().min(1).max(1000),
    }),
  }),
  async (req, res) => {
    const result = await Signal.updateOne(
      { _id: req.body.key, status: "open" },
      {
        $set: {
          status: "resolved",
          notes: req.body.notes,
          reviewer: req.user._id,
        },
      },
    );
    if (!result.modifiedCount)
      throw new ApiError(409, "REVIEW_CLOSED", "Review is no longer open");
    res.sendStatus(204);
  },
);
module.exports = router;
