const express = require("express");
const mongoose = require("mongoose");
const helmet = require("helmet");
const cors = require("cors");
const { rateLimit } = require("express-rate-limit");
const { randomUUID } = require("node:crypto");
const { ApiError, errors } = require("./middleware/errors");
const { createMailer } = require("./services/mail");
const { serveImage } = require("./services/images");

const { logger } = require("./services/logger.mts");

function createApp(config, { sendMail = createMailer(config), log = logger, limits = {}, provider } = {}) {
  if (provider && config.NODE_ENV === "production") throw new Error("Injected payment providers require a development or test environment");
  provider ??= require("./services/payments").razorpay(config);
  const app = express();
  app.disable("x-powered-by");
  Object.assign(app.locals, { config, sendMail, log, provider });
  app.use((req, res, next) => {
    req.id = randomUUID();
    res.set("X-Request-Id", req.id);
    res.on("finish", () => log("info", "request_finished", {
      requestId: req.id, method: req.method, status: res.statusCode
    }));
    next();
  });
  app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    strictTransportSecurity: config.NODE_ENV === "production" ? undefined : false
  }));
  app.use(cors({
    origin(origin, done) {
      if (!origin) return done(null, false);
      if (config.CORS_ORIGINS.includes(origin)) return done(null, true);
      done(new ApiError(403, "ORIGIN_DENIED", "Origin is not allowed"));
    }
  }));
  const limiter = (limit, windowMs) => rateLimit({
    limit, windowMs, standardHeaders: "draft-7", legacyHeaders: false,
    handler: (req, res, next) => next(new ApiError(429, "RATE_LIMIT", "Too many requests. Try again later."))
  });
  app.use("/api", limiter(limits.api ?? 300, 60_000));
  app.use("/api/auth", limiter(limits.auth ?? 60, 15 * 60_000));
  app.use(["/api/auth/login", "/api/auth/register"], limiter(limits.credentials ?? 20, 15 * 60_000));
  app.use(["/api/auth/resend-verification", "/api/auth/request-password-reset"], limiter(limits.mail ?? 10, 15 * 60_000));
  app.post("/api/payments/webhook", express.raw({ type: "application/json", limit: "64kb" }), require("./services/payments").webhook);
  app.use(express.json({ limit: "32kb" }));
  app.use(["/api/auth", "/api/profile", "/api/orders", "/api/market", "/api/admin"], (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  app.get("/", (req, res) => res.send("CampusMart API"));
  app.get("/health/live", (req, res) => res.json({ status: "ok" }));
  app.get("/health/ready", (req, res, next) => {
    if (mongoose.connection.readyState !== 1) return next(new ApiError(503, "DB_UNAVAILABLE", "Database is unavailable"));
    res.json({ status: "ready" });
  });
  app.get("/uploads/:filename", serveImage);
  app.use("/api/auth", require("./routes/authRoutes"));
  app.use("/api/market", require("./routes/marketRoutes"));
  app.use("/api/discovery", require("./routes/discoveryRoutes"));
  app.use("/api/intelligence", require("./routes/intelligenceRoutes"));
  app.use("/api/orders", require("./routes/orderRoutes"));
  app.use("/api/admin", require("./routes/adminRoutes"));
  app.use("/api/categories", require("./routes/categoryRoutes"));
  app.use("/api/products", require("./routes/productRoutes"));
  app.get("/api/profile", require("./middleware/authMiddleware"), require("./validation/schemas").validate(), (req, res) => {
    const { publicUser } = require("./services/identity");
    res.json({ message: "Protected route accessed", user: publicUser(req.user, config) });
  });
  app.use((req, res, next) => next(new ApiError(404, "NOT_FOUND", "Route not found")));
  app.use(errors);
  return app;
}

module.exports = { createApp, logger };
