const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { mkdtemp, mkdir, readdir, rm } = require("node:fs/promises");
const { randomBytes, createHash } = require("node:crypto");
const { createServer } = require("node:net");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const sharp = require("sharp");
const { createApp } = require("../app");
const { loadConfig } = require("../config/env");
const { applyIndexes, countEmailConflicts } = require("../services/indexes");
const { issueSession } = require("../services/identity");
const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");
const Category = require("../models/Category");

const secret = randomBytes(32).toString("hex");
const oldPassword = "Test original passphrase";
const configEnv = {
  NODE_ENV: "test", JWT_SECRET: secret, APP_ORIGIN: "http://localhost:5173",
  CORS_ORIGINS: "http://localhost:5173", CAMPUS_EMAIL_DOMAINS: "campus.example", MAIL_MODE: "local"
};
let root, mongo, server, origin, config, env, fixtures, png;
const mail = [];
const logs = [];
const log = (level, event, fields) => logs.push({ level, event, ...fields });
const tokenFor = user => issueSession(user, secret);
const mailToken = (email, route) => {
  const message = mail.findLast(item => item.to === email && item.text.includes("/" + route + "#"));
  assert.ok(message, "expected mocked mail with identity link");
  return new URLSearchParams(new URL(message.text.split("\n").at(-1)).hash.slice(1)).get("token");
};

async function freePort() {
  const socket = createServer().listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  return port;
}

async function stop(child) {
  if (child?.pid && child.exitCode === null && child.signalCode === null) {
    const exited = once(child, "exit");
    child.kill();
    await exited;
  }
}

function launch(command, args, options = {}) {
  const child = spawn(command, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"], ...options });
  child.output = "";
  for (const stream of [child.stdout, child.stderr]) {
    stream.on("data", data => { child.output = (child.output + data).slice(-10000); });
  }
  child.on("error", error => { child.launchError = error; });
  return child;
}

async function waitFor(child, marker) {
  for (let attempt = 0; attempt < 150; attempt++) {
    if (child.launchError) throw new Error("Cannot start test process. Install mongod or set MONGOD_BINARY.", { cause: child.launchError });
    if (child.exitCode !== null) throw new Error("Test process exited before readiness: " + child.output);
    if (child.output.includes(marker)) return;
    await delay(100);
  }
  throw new Error("Test process readiness timeout: " + marker);
}

async function request(route, { method = "GET", token, body, form, headers, base = origin } = {}) {
  const response = await fetch(base + route, {
    method,
    headers: {
      ...(token && { Authorization: "Bearer " + token }),
      ...(body !== undefined && { "Content-Type": "application/json" }),
      ...headers
    },
    body: form || (body === undefined ? undefined : JSON.stringify(body))
  });
  const data = response.headers.get("content-type")?.includes("json") ? await response.json() : await response.arrayBuffer();
  return { status: response.status, data, headers: response.headers };
}

function imageForm(buffer, field = "profile_image", filename = "photo.png") {
  const form = new FormData();
  form.append(field, new Blob([buffer], { type: "image/png" }), filename);
  return form;
}

before(async () => {
  root = await mkdtemp(path.join(tmpdir(), "campusmart-test-"));
  const dbPath = path.join(root, "data");
  await mkdir(dbPath);
  const port = await freePort();
  mongo = launch(process.env.MONGOD_BINARY || "mongod", ["--dbpath", dbPath, "--port", String(port), "--bind_ip", "127.0.0.1"]);
  await waitFor(mongo, "Waiting for connections");
  env = {
    ...configEnv, MONGO_URI: "mongodb://127.0.0.1:" + port + "/campusmart_test",
    UPLOAD_DIR: path.join(root, "uploads"), MAIL_DIR: path.join(root, "mail")
  };
  config = loadConfig(env);
  await mongoose.connect(config.MONGO_URI, { autoIndex: false, serverSelectionTimeoutMS: 5000 });
  await applyIndexes();
  const hash = await bcrypt.hash(oldPassword, 10);
  const users = await User.create([
    { name: "Seller", email: "seller@campus.example", password: hash, emailVerifiedAt: new Date() },
    { name: "Buyer", email: "buyer@campus.example", password: hash, emailVerifiedAt: new Date() },
    { name: "Admin", email: "admin@campus.example", password: hash, role: "admin", emailVerifiedAt: new Date() },
    { name: "Pending admin", email: "pending-admin@campus.example", password: hash, role: "admin" }
  ]);
  const [seller, buyer, admin, pendingAdmin] = users;
  const category = await Category.create({ name: "Books" });
  const listing = await Product.create({
    seller: seller._id, product_name: "Textbook [1]", price: 125, category: category._id,
    meeting_location: "Library", approval_status: "Approved"
  });
  const pending = await Product.create({
    seller: seller._id, product_name: "New listing", price: 15, category: category._id, meeting_location: "Library"
  });
  const order = await Order.create({ buyer: buyer._id, product: listing._id, price: 125 });
  fixtures = { seller, buyer, admin, pendingAdmin, category, listing, pending, order };
  png = await sharp({ create: { width: 4, height: 4, channels: 3, background: "#aaccee" } }).png().toBuffer();
  server = createApp(config, { log, sendMail: async message => { mail.push(message); } }).listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = "http://127.0.0.1:" + server.address().port;
});

after(async () => {
  try {
    if (server) await new Promise(resolve => server.close(resolve));
    await mongoose.disconnect();
  } finally {
    await stop(mongo);
    if (root) await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});

test("register normalizes campus email, hashes credentials and rejects mass assignment and duplicates", async () => {
  const body = { name: "New student", email: "  NEW@Campus.Example  ", password: oldPassword };
  assert.equal((await request("/api/auth/register", { method: "POST", body: { ...body, role: "admin" } })).status, 400);
  assert.equal((await request("/api/auth/register", { method: "POST", body: { ...body, email: "other@example.org" } })).status, 400);
  const result = await request("/api/auth/register", { method: "POST", body });
  assert.equal(result.status, 201);
  assert.equal(result.data.user.email, "new@campus.example");
  assert.equal(result.data.user.emailVerified, false);
  assert.equal(result.data.user.role, "student");
  assert.equal(result.data.user.password, undefined);
  assert.equal((await request("/api/auth/register", { method: "POST", body })).status, 409);
  const stored = await User.findById(result.data.user._id).select("+password +verificationHash");
  assert.ok(await bcrypt.compare(oldPassword, stored.password));
  assert.notEqual(stored.password, oldPassword);
  assert.equal(stored.verificationHash, createHash("sha256").update(mailToken(stored.email, "verify-email")).digest("hex"));
  assert.equal((await User.findById(stored._id)).password, undefined);
});

test("login handles normalized legacy addresses, hides secrets and rejects incorrect credentials", async () => {
  const hash = await bcrypt.hash(oldPassword, 10);
  await User.collection.insertOne({ name: "Existing", email: "MiXeD@Campus.Example", password: hash, role: "student" });
  const result = await request("/api/auth/login", { method: "POST", body: { email: "mixed@campus.example", password: oldPassword } });
  assert.equal(result.status, 200);
  assert.ok(result.data.token);
  assert.equal(result.data.user.password, undefined);
  assert.equal(result.data.user.emailVerified, false);
  const bad = await request("/api/auth/login", { method: "POST", body: { email: "mixed@campus.example", password: "wrong" } });
  const missing = await request("/api/auth/login", { method: "POST", body: { email: "missing@campus.example", password: "wrong" } });
  assert.equal(bad.status, 401);
  assert.equal(bad.data.message, missing.data.message);
});

test("verification rejects unverified writes and expired or replayed tokens, with per-account resend cooldown", async () => {
  const email = "confirm@campus.example";
  const result = await request("/api/auth/register", { method: "POST", body: { name: "Confirm", email, password: oldPassword } });
  assert.equal(result.status, 201);
  const id = result.data.user._id;
  const login = await request("/api/auth/login", { method: "POST", body: { email, password: oldPassword } });
  const token = login.data.token;
  assert.equal((await request("/api/orders/" + fixtures.listing.id, { method: "POST", token })).data.code, "EMAIL_UNVERIFIED");
  const first = mailToken(email, "verify-email");
  const resend = () => request("/api/auth/resend-verification", { method: "POST", body: { email } });
  assert.equal((await resend()).status, 202);
  assert.equal(mail.filter(item => item.to === email).length, 1);
  await User.updateOne({ _id: id }, { verificationExpiresAt: new Date(0), verificationSentAt: new Date(0) });
  const verify = token => request("/api/auth/verify-email", { method: "POST", body: { token } });
  assert.equal((await verify(first)).data.code, "INVALID_TOKEN");
  const resends = await Promise.all([resend(), resend()]);
  assert.ok(resends.every(entry => entry.status === 202));
  assert.equal(mail.filter(item => item.to === email).length, 2);
  const second = mailToken(email, "verify-email");
  assert.notEqual(second, first);
  const results = await Promise.all([verify(second), verify(second)]);
  assert.deepEqual(results.map(entry => entry.status).sort(), [200, 400]);
  const profile = await request("/api/auth/profile", { token });
  assert.equal(profile.data.emailVerified, true);
  assert.equal(profile.data.verificationHash, undefined);
});

test("legacy plaintext is rejected until mailbox-controlled reset and reset tokens are single-use", async () => {
  const email = "legacy@campus.example";
  const legacy = await User.create({ name: "Legacy", email, password: oldPassword });
  const login = password => request("/api/auth/login", { method: "POST", body: { email, password } });
  assert.equal((await login(oldPassword)).status, 401);
  const resetLink = () => request("/api/auth/request-password-reset", { method: "POST", body: { email } });
  assert.equal((await resetLink()).status, 202);
  const expired = mailToken(email, "reset-password");
  const password = "Test replacement passphrase";
  const reset = token => request("/api/auth/reset-password", { method: "POST", body: { token, password } });
  const stored = await User.findById(legacy.id).select("+resetHash +password");
  assert.equal(stored.resetHash, createHash("sha256").update(expired).digest("hex"));
  assert.equal(stored.password, oldPassword);
  await User.updateOne({ _id: legacy.id }, { resetExpiresAt: new Date(0), resetSentAt: new Date(0) });
  assert.equal((await reset(expired)).status, 400);
  await resetLink();
  const token = mailToken(email, "reset-password");
  assert.equal((await reset(token)).status, 200);
  assert.equal((await reset(token)).status, 400);
  assert.equal((await login(oldPassword)).status, 401);
  assert.equal((await login(password)).status, 200);
  const user = await User.findById(legacy.id).select("+password");
  assert.ok(await bcrypt.compare(password, user.password));
  assert.equal(user.emailVerifiedAt, undefined);
});

test("password change requires the current password and invalidates previous JWTs", async () => {
  const email = "change@campus.example";
  const user = await User.create({ name: "Change", email, password: await bcrypt.hash(oldPassword, 10) });
  const token = tokenFor(user);
  const password = "Test new account passphrase";
  const update = body => request("/api/auth/profile", { method: "PUT", token, body });
  assert.equal((await update({ password })).status, 400);
  assert.equal((await update({ currentPassword: "wrong", password })).data.code, "INVALID_CURRENT_PASSWORD");
  assert.equal((await update({ role: "admin" })).status, 400);
  assert.equal((await update({ currentPassword: oldPassword, password })).data.signInRequired, true);
  assert.equal((await request("/api/auth/profile", { token })).status, 401);
  const stored = await User.findById(user.id).select("+password");
  assert.ok(await bcrypt.compare(password, stored.password));
  assert.notEqual(stored.password, password);
});

test("protected routes reject missing, invalid, expired and wrong-audience JWTs", async () => {
  const { buyer } = fixtures;
  const sign = options => jwt.sign({ version: 0 }, secret, {
    subject: buyer.id, issuer: "campusmart", audience: "campusmart-web", ...options
  });
  for (const token of [undefined, "malformed", sign({ expiresIn: -1 }), sign({ audience: "other" })]) {
    assert.equal((await request("/api/auth/profile", { token })).status, 401);
  }
  assert.equal((await request("/api/auth/profile", { token: tokenFor(buyer) })).status, 200);
});

test("admin list, moderation, category deletion and promotion enforce role and verification", async () => {
  const { admin, pendingAdmin, buyer, pending } = fixtures;
  const adminToken = tokenFor(admin);
  const buyerToken = tokenFor(buyer);
  const list = token => request("/api/products/admin/all", { token });
  assert.equal((await list()).status, 401);
  assert.equal((await list(buyerToken)).status, 403);
  assert.equal((await list(tokenFor(pendingAdmin))).data.code, "EMAIL_UNVERIFIED");
  const allowed = await list(adminToken);
  assert.equal(allowed.status, 200);
  assert.ok(allowed.data.some(row => row._id === pending.id));
  const category = await Category.create({ name: "Disposable" });
  const remove = token => request("/api/categories/" + category.id, { method: "DELETE", token });
  assert.equal((await remove(buyerToken)).status, 403);
  assert.equal((await remove(adminToken)).status, 200);
  assert.equal(await Category.exists({ _id: category.id }), null);
  const promote = await request("/api/auth/admin/make-admin/" + buyer.id, { method: "PUT", token: buyerToken });
  assert.equal(promote.status, 403);
  assert.equal((await User.findById(buyer.id)).role, "student");
  const invalidStatus = await request("/api/products/approve/" + pending.id, { method: "PUT", token: adminToken, body: { status: "Sold" } });
  assert.equal(invalidStatus.status, 400);
  const moderate = () => request("/api/products/approve/" + pending.id, { method: "PUT", body: { status: "Rejected" }, token: adminToken });
  assert.equal((await moderate()).data.product.approval_status, "Rejected");
});

test("listing visibility, seller email privacy and listing and order ownership", async () => {
  const { listing, pending, buyer, seller, order } = fixtures;
  const detail = await request("/api/products/" + listing.id);
  assert.equal(detail.status, 200);
  assert.deepEqual(Object.keys(detail.data.seller).sort(), ["_id", "name"]);
  assert.equal((await request("/api/products/" + pending.id)).status, 404);
  assert.equal((await request("/api/products/" + pending.id, { token: tokenFor(seller) })).status, 200);
  assert.equal((await request("/api/products/" + listing.id, { method: "PUT", token: tokenFor(buyer), body: { price: 10 } })).status, 403);
  assert.equal((await request("/api/products/" + pending.id, { method: "PUT", token: tokenFor(seller), body: { price: 19.50 } })).status, 200);
  assert.equal((await Product.findById(pending.id)).price, 19.5);
  assert.equal((await request("/api/products/" + listing.id, { method: "DELETE", token: tokenFor(seller) })).status, 409);
  assert.equal((await request("/api/orders/cancel/" + order.id, { method: "PUT", token: tokenFor(seller) })).status, 403);
  assert.equal((await request("/api/orders/my-orders", { token: tokenFor(seller) })).data.length, 0);
});

test("client payment confirmation cannot change the stored order", async () => {
  const { order, buyer } = fixtures;
  const route = "/api/orders/pay/" + order.id;
  assert.equal((await request(route, { method: "PUT" })).status, 401);
  assert.equal((await request(route, { method: "PUT", token: tokenFor(buyer) })).data.code, "PAYMENT_DISABLED");
  const current = await Order.findById(order.id);
  assert.equal(current.payment_status, "Pending");
  assert.equal(current.order_status, "Placed");
});

test("verified buyer can place and cancel an unpaid order while the seller can read it", async () => {
  const { buyer, seller, category } = fixtures;
  const listing = await Product.create({
    seller: seller._id, product_name: "Order smoke listing", price: 30, category: category._id,
    meeting_location: "Library", approval_status: "Approved"
  });
  const placed = await request("/api/orders/" + listing.id, { method: "POST", token: tokenFor(buyer) });
  assert.equal(placed.status, 201);
  assert.equal(placed.data.order.payment_status, "Pending");
  const sellerOrders = await request("/api/orders/seller-orders", { token: tokenFor(seller) });
  assert.ok(sellerOrders.data.some(order => order._id === placed.data.order._id));
  const cancel = () => request("/api/orders/cancel/" + placed.data.order._id, { method: "PUT", token: tokenFor(buyer) });
  assert.equal((await cancel()).data.order.order_status, "Cancelled");
  assert.equal((await cancel()).status, 200);
  assert.equal((await Product.findById(listing.id)).approval_status, "Approved");
});

test("validates identifiers, scalar payloads, catalogue filters, price, category and unknown fields", async () => {
  const { buyer, category } = fixtures;
  for (const route of ["/api/products/abcdef", "/api/products?page=-1", "/api/products?sort=bad", "/api/products?page=1&page=2", "/api/products?category=wrong"]) {
    assert.equal((await request(route)).data.code, "INVALID_INPUT");
  }
  const literal = await request("/api/products?keyword=" + encodeURIComponent("[1]"));
  assert.equal(literal.status, 200);
  assert.equal(literal.data.products.length, 1);
  assert.equal((await request("/api/auth/login", { method: "POST", body: { email: { $ne: "" }, password: oldPassword } })).status, 400);
  const body = { product_name: "Item", category: category.id, price: -10, meeting_location: "Library" };
  const add = body => request("/api/products/add", { method: "POST", token: tokenFor(buyer), body });
  assert.equal((await add(body)).status, 400);
  assert.equal((await add({ ...body, price: 10, category: "123456789012345678901234" })).data.code, "INVALID_CATEGORY");
  assert.equal((await add({ ...body, price: 10, seller: buyer.id })).status, 400);
  assert.equal((await add({ ...body, price: "10.50" })).status, 201);
});

test("uploads require authorization and canonicalize a genuine image into WebP", async () => {
  const { buyer, seller, pending } = fixtures;
  const upload = (form, token) => request("/api/auth/profile", { method: "PUT", form, token });
  assert.equal((await upload(imageForm(png))).status, 401);
  const forbidden = await request("/api/products/" + pending.id, { method: "PUT", token: tokenFor(buyer), form: imageForm(png, "image") });
  assert.equal(forbidden.status, 403);
  const good = await upload(imageForm(png, "profile_image", "../untrusted.png"), tokenFor(seller));
  assert.equal(good.status, 200);
  assert.match(good.data.user.profile_image, /^uploads\/[a-f0-9-]{36}\.webp$/);
  const image = await request("/" + good.data.user.profile_image);
  assert.equal(image.status, 200);
  assert.match(image.headers.get("content-type"), /^image\/webp/);
  assert.equal((await sharp(Buffer.from(image.data)).metadata()).format, "webp");
  assert.equal((await request("/uploads/bad.svg")).status, 404);

  const add = imageForm(png, "image");
  for (const [key, value] of Object.entries({
    product_name: "Photo listing", price: "19.95", category: fixtures.category.id, meeting_location: "Library"
  })) add.append(key, value);
  const created = await request("/api/products/add", { method: "POST", token: tokenFor(seller), form: add });
  assert.equal(created.status, 201);
  assert.match(created.data.product.image, /^uploads\/[a-f0-9-]{36}\.webp$/);
  assert.equal(created.data.product.price, 19.95);
});

test("uploads reject oversized files, unsupported content, excess files and persistence failures without residue", async t => {
  const token = tokenFor(fixtures.seller);
  const upload = form => request("/api/auth/profile", { method: "PUT", form, token });
  const dir = config.UPLOAD_DIR;
  const existing = (await readdir(dir)).sort();
  assert.equal((await upload(imageForm(Buffer.alloc(3 * 1024 * 1024 + 1)))).status, 413);
  assert.equal((await upload(imageForm(Buffer.from("not an image")))).status, 415);
  const multiple = imageForm(png);
  multiple.append("profile_image", new Blob([png]), "second.png");
  assert.equal((await upload(multiple)).status, 400);
  const failure = t.mock.method(User, "findOneAndUpdate", async () => { throw new Error("private test diagnostic"); });
  const result = await upload(imageForm(png));
  failure.mock.restore();
  assert.equal(result.status, 500);
  assert.equal(result.data.message, "An unexpected error occurred");
  assert.deepEqual((await readdir(dir)).sort(), existing);
  assert.ok(logs.some(entry => entry.event === "request_failed" && entry.requestId === result.data.requestId));
  assert.ok(!JSON.stringify(logs).includes("private test diagnostic"));
});

test("CORS, Helmet, body limits, unknown routes and malformed JSON use safe responses", async () => {
  const approved = await request("/health/live", { headers: { Origin: config.APP_ORIGIN } });
  assert.equal(approved.headers.get("access-control-allow-origin"), config.APP_ORIGIN);
  assert.equal(approved.headers.get("x-content-type-options"), "nosniff");
  assert.equal((await request("/health/live", { headers: { Origin: "http://invalid.example" } })).data.code, "ORIGIN_DENIED");
  const tooLarge = await request("/api/auth/login", { method: "POST", body: { data: "a".repeat(33000) } });
  assert.equal(tooLarge.status, 413);
  const invalid = await fetch(origin + "/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{"
  });
  assert.equal((await invalid.json()).code, "INVALID_JSON");
  assert.equal((await request("/api/unknown")).data.code, "NOT_FOUND");
});

test("general and authentication rate limits reject excess requests with retry guidance", async () => {
  const limited = createApp(config, { log, sendMail: async () => {}, limits: { api: 4, credentials: 1 } }).listen(0, "127.0.0.1");
  await once(limited, "listening");
  const base = "http://127.0.0.1:" + limited.address().port;
  try {
    assert.equal((await request("/api/auth/login", { base, method: "POST", body: {} })).status, 400);
    const blocked = await request("/api/auth/login", { base, method: "POST", body: {} });
    assert.equal(blocked.status, 429);
    assert.ok(blocked.headers.get("retry-after"));
    assert.equal((await request("/api/products", { base })).status, 200);
    assert.equal((await request("/api/products", { base })).status, 200);
    assert.equal((await request("/api/products", { base })).status, 429);
  } finally {
    await new Promise(resolve => limited.close(resolve));
  }
});

test("production forbids local mail or insecure origins and invalid config names keys only", () => {
  assert.throws(() => loadConfig({ ...env, NODE_ENV: "production" }), /requires SMTP and HTTPS/);
  assert.throws(() => loadConfig({ ...env, JWT_SECRET: "private-incorrect-value" }), error => (
    error.message.includes("JWT_SECRET") && !error.message.includes("private-incorrect-value")
  ));
});

test("case-folded email uniqueness is enforced without rewriting legacy addresses", async () => {
  await assert.rejects(User.collection.insertOne({
    name: "Duplicate", email: "BUYER@campus.example"
  }), { code: 11000 });
  assert.equal(await countEmailConflicts(), 0);
  assert.ok(await User.collection.findOne({ email: "MiXeD@Campus.Example" }));
});

test("server entry point starts against isolated Mongo and responds to readiness and API smoke checks", async () => {
  const port = await freePort();
  const child = launch(process.execPath, [path.join(__dirname, "../server.js")], {
    env: { ...process.env, ...env, MONGO_URI: env.MONGO_URI + "_startup", PORT: String(port), HOST: "127.0.0.1" }
  });
  try {
    await waitFor(child, "server_listening");
    const base = "http://127.0.0.1:" + port;
    assert.equal((await request("/health/ready", { base })).data.status, "ready");
    assert.equal((await request("/api/categories", { base })).status, 200);
    const result = await request("/api/auth/register", {
      base, method: "POST", body: { name: "Local mail smoke", email: "smoke@campus.example", password: oldPassword }
    });
    assert.equal(result.status, 201);
    assert.equal((await readdir(config.MAIL_DIR)).length, 1);
  } finally {
    await stop(child);
  }
});
