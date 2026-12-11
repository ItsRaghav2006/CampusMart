const { Server } = require("socket.io");
const User = require("../models/User");
const Order = require("../models/Order");
const { Notice, Message } = require("../models/Commerce");
const { readSession, isVerified } = require("./identity");
const { expire } = require("./commerce");

async function reminders() {
  const overdue = { reservation: "allocated", deadline: { $lte: new Date() }, "dispute.status": { $ne: "open" } };
  const due = await Order.find(overdue).select("_id").limit(50);
  const { tx, record } = require("./commerce");
  for (const item of due) await tx(async session => {
    const order = await Order.findOne({ _id: item._id, ...overdue }).session(session);
    if (!order) return;
    order.dispute = { status: "open", reason: "fulfillment_deadline", description: "Handover deadline elapsed. Review with both participants." };
    await require("../models/Commerce").Code.deleteOne({ _id: order._id }, { session });
    await record(order, "fulfillment_deadline", null, session);
  });
  const rows = await Order.find({ reservation: "allocated", fulfillment: { $in: ["scheduled", "ready"] },
    "schedule.time": { $gt: new Date(), $lte: new Date(Date.now() + 3600000) } }).select("buyer seller schedule").lean();
  for (const row of rows) {
    for (const user of [row.buyer, row.seller]) {
      const key = "reminder/" + row._id + "/" + row.schedule.time.getTime();
      await Notice.updateOne({ user, key }, { $setOnInsert: { order: row._id, event: "pickup_reminder" } }, { upsert: true });
    }
  }
}

function attachRealtime(server, config, log) {
  const io = new Server(server, { maxHttpBufferSize: 8192, cors: { origin: config.CORS_ORIGINS },
    allowRequest: (req, done) => done(null, !req.headers.origin || config.CORS_ORIGINS.includes(req.headers.origin)) });
  async function authenticate(socket) {
    const claims = readSession(socket.handshake.auth.token, config.JWT_SECRET);
    const user = await User.findById(claims.sub).select("+sessionVersion");
    if (!user || !isVerified(user, config) || claims.version !== (user.sessionVersion ?? 0)) throw new Error("Session expired");
    return { id: user.id, expires: claims.exp * 1000 };
  }
  io.use(async (socket, next) => {
    try { socket.data.session = await authenticate(socket); next(); }
    catch { next(new Error("Sign in and verify your email")); }
  });
  io.on("connection", socket => {
    socket.join(socket.data.session.id);
    const timer = setTimeout(() => socket.disconnect(true), Math.max(0, socket.data.session.expires - Date.now()));
    socket.on("disconnect", () => clearTimeout(timer));
  });
  let stream, restartTimer, closing = false;
  const watch = () => {
    stream = Notice.watch([{ $match: { operationType: "insert" } }]);
    stream.on("change", onChange);
    stream.on("error", () => log("warn","notification_stream_interrupted"));
    stream.once("close", () => { if (!closing) restartTimer = setTimeout(watch, 2000); });
  };
  async function onChange(change) {
    const notice = change.fullDocument;
    for (const socketId of io.sockets.adapter.rooms.get(String(notice.user)) || []) {
      const socket = io.sockets.sockets.get(socketId);
      try {
        await authenticate(socket);
        socket.emit("notice", { id: notice._id, event: notice.event });
        if (notice.event === "message") {
          const message = await Message.findOne({ _id: notice.key.slice(8), recipient: notice.user }).lean();
          if (message) socket.emit("message", message);
        }
      } catch { socket?.disconnect(true); }
    }
  }
  watch();
  const stopSweep = require("./scheduler").scheduleTask(async () => { await expire(); await reminders(); },
    30000,() => log("warn","commerce_sweep_failed"),false);
  io.stopWorkers = async () => {
    closing = true;
    clearTimeout(restartTimer);
    await Promise.all([stopSweep(),stream.close().catch(() => {})]);
  };
  server.once("close",() => { if (!closing) void io.stopWorkers(); });
  return io;
}
module.exports = { attachRealtime, reminders };
