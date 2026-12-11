const { z } = require("zod");
const path = require("node:path");

const origin = z.string().refine(value => {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && url.origin === value;
  } catch { return false; }
});
const csv = item => z.string().transform(value => value.split(",").map(part => part.trim())).pipe(z.array(item).min(1));
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MONGO_URI: z.string().regex(/^mongodb(\+srv)?:\/\/[^\s]+$/),
  JWT_SECRET: z.string().min(32).refine(value => !/^replace[-_]/i.test(value)),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  HOST: z.string().default("127.0.0.1"),
  DISCOVERY_URL: z.string().regex(/^http:\/\/(?:127\.0\.0\.1|ai):\d{1,5}$/).optional(),
  DISCOVERY_TOKEN: z.string().min(32).optional(),
  DISCOVERY_TIMEOUT_MS: z.coerce.number().int().min(10).max(10000).default(1800),
  VISUAL_SEARCH: z.enum(["true","false"]).default("false").transform(v=>v==="true"),
  LOCAL_LLM_URL: z.string().regex(/^http:\/\/127\.0\.0\.1:\d{1,5}$/).optional(),
  LOCAL_LLM_MODEL: z.string().max(80).optional(),
  TRUST_DUPLICATE_THRESHOLD: z.coerce.number().min(0.5).max(1).default(0.85),
  TRUST_PRICE_FACTOR: z.coerce.number().min(1.5).max(20).default(3),
  TRUST_IMAGE_THRESHOLD: z.coerce.number().min(0.9).max(1).default(0.99),
  CHECKOUT_MINUTES: z.coerce.number().int().min(1).max(60).default(15),
  FULFILLMENT_DAYS: z.coerce.number().int().min(1).max(30).default(7),
  RAZORPAY_KEY_ID: z.string().regex(/^rzp_test_[a-zA-Z0-9]+$/).optional(),
  RAZORPAY_KEY_SECRET: z.string().min(8).optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().min(16).optional(),
  APP_ORIGIN: origin,
  CORS_ORIGINS: csv(origin),
  MAIL_MODE: z.enum(["local", "smtp", "disabled"]).default("local"),
  METRICS_INTERNAL: z.enum(["true","false"]).default("false"),
  TRUST_PROXY: z.enum(["0","1"]).default("0"),
  MAIL_TEST_RECIPIENT: z.email().optional(),
  MAIL_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASSWORD: z.string().min(1).optional(),
  MAIL_FROM: z.email().optional(),
  UPLOAD_DIR: z.string().optional(),
  MAIL_DIR: z.string().optional()
});

function loadConfig(env = process.env) {
  const result = schema.safeParse(Object.fromEntries(Object.entries(env).filter(([, value]) => value !== "")));
  if (!result.success) {
    throw new Error("Invalid configuration keys: " + [...new Set(result.error.issues.map(issue => issue.path.join(".")))].join(", "));
  }
  const config = result.data;
  if (Boolean(config.DISCOVERY_URL) !== Boolean(config.DISCOVERY_TOKEN)) throw new Error("Configure DISCOVERY_URL and DISCOVERY_TOKEN together");
  if (config.NODE_ENV === "production" && (config.MAIL_MODE === "local" || !config.APP_ORIGIN.startsWith("https://") || config.CORS_ORIGINS.some(url => !url.startsWith("https://")))) {
    throw new Error("Production requires SMTP and HTTPS or explicit disabled email with HTTPS");
  }
  if (config.NODE_ENV === "production") {
    if (["DEMO_SEED","VITE_LOCAL_MOCK_PAYMENTS","LOCAL_MOCK_PAYMENTS"].some(key => /^(1|true)$/i.test(env[key] || ""))) throw new Error("Demo controls forbidden in production");
    const paymentKeys = [config.RAZORPAY_KEY_ID,config.RAZORPAY_KEY_SECRET,config.RAZORPAY_WEBHOOK_SECRET].filter(Boolean);
    if (paymentKeys.length && paymentKeys.length !== 3) throw new Error("Incomplete payment credentials");
    if (!/^mongodb(?:\+srv)?:\/\/[^/]+@/.test(config.MONGO_URI) ||
        new Set(config.JWT_SECRET).size < 10 || (config.DISCOVERY_TOKEN && (new Set(config.DISCOVERY_TOKEN).size < 10 || config.DISCOVERY_TOKEN === config.JWT_SECRET)) ||
        ["localhost", "127.0.0.1", "[::1]"].includes(new URL(config.APP_ORIGIN).hostname)) throw new Error("Unsafe production configuration");
  }
  if (config.MAIL_MODE === "smtp" && (config.NODE_ENV === "test" || (config.NODE_ENV === "development" && !config.MAIL_TEST_RECIPIENT))) throw new Error("Development SMTP requires an authorized MAIL_TEST_RECIPIENT and is forbidden in tests");
  if (config.MAIL_MODE === "smtp" && (!config.SMTP_HOST || !config.MAIL_FROM || Boolean(config.SMTP_USER) !== Boolean(config.SMTP_PASSWORD))) {
    throw new Error("SMTP requires SMTP_HOST, MAIL_FROM and paired SMTP_USER / SMTP_PASSWORD when authentication is enabled");
  }
  config.UPLOAD_DIR = path.resolve(config.UPLOAD_DIR ?? path.join(__dirname, "../uploads"));
  config.MAIL_DIR = path.resolve(config.MAIL_DIR ?? path.join(__dirname, "../.mail"));
  const relative = path.relative(config.UPLOAD_DIR, config.MAIL_DIR);
  if (!relative || (!relative.startsWith(".." + path.sep) && relative !== ".." && !path.isAbsolute(relative))) {
    throw new Error("MAIL_DIR must be outside UPLOAD_DIR");
  }
  return config;
}

module.exports = { loadConfig };
