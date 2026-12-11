const { z } = require("zod");
const { ApiError } = require("../middleware/errors");

const id = z.string().regex(/^[a-f\d]{24}$/i);
const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const text = max => z.string().trim().min(1).max(max);
const password = min => z.string().min(min).refine(value => Buffer.byteLength(value, "utf8") <= 72);
const newPassword = password(10);
const price = z.union([z.number(), z.string().regex(/^\d+(?:\.\d{1,2})?$/).transform(Number)])
  .refine(value => value > 0 && value <= 10000000 && Math.abs(value * 100 - Math.round(value * 100)) < 0.000001);
const listing = z.strictObject({
  deliveryEnabled: z.union([z.boolean(), z.stringbool()]).optional(),
  deliveryFeeMinor: z.coerce.number().int().min(0).max(100000).optional(),
  product_name: text(120),
  price,
  description: z.string().trim().max(3000).optional(),
  product_condition: z.enum(["new", "used"]).optional(),
  category: id,
  meeting_location: text(180)
});
const token = z.string().regex(/^[a-f\d]{64}$/);
const empty = z.strictObject({});
const schemas = {
  register: z.strictObject({ name: text(80), campus: z.string().trim().max(100).optional(), email, password: newPassword }),
  login: z.strictObject({ email, password: password(1) }),
  email: z.strictObject({ email }),
  verify: z.strictObject({ token }),
  reset: z.strictObject({ token, password: newPassword }),
  profile: z.strictObject({
    name: text(80).optional(),
    phone: z.string().trim().max(25).regex(/^[+\d ()-]*$/).optional(),
    password: newPassword.optional(),
    currentPassword: password(1).optional()
  }).refine(body => Boolean(body.password) === Boolean(body.currentPassword), { path: ["currentPassword"] }),
  category: z.strictObject({ name: text(80) }),
  approve: z.strictObject({ status: z.enum(["Approved", "Rejected"]) }),
  listing,
  editListing: listing.partial(),
  catalog: z.strictObject({
    page: z.string().regex(/^[1-9]\d{0,3}$/).transform(Number).optional(),
    keyword: z.string().trim().max(100).optional(),
    sort: z.enum(["low", "high", "newest", ""]).optional(),
    category: z.union([id, z.literal("")]).optional()
  })
};

function validate({ body = empty, params = empty, query = empty } = {}) {
  return (req, res, next) => {
    const result = z.object({ body, params, query }).safeParse({
      body: req.body ?? {}, params: req.params, query: req.query
    });
    if (!result.success) {
      const issue = result.error.issues[0];
      const field = issue.code === "unrecognized_keys" ? issue.path[0] : issue.path.join(".");
      return next(new ApiError(400, "INVALID_INPUT", "Invalid request " + field));
    }
    req.input = result.data;
    req.body = result.data.body;
    next();
  };
}

const params = (key = "id") => z.strictObject({ [key]: id });
module.exports = { validate, params, schemas };
