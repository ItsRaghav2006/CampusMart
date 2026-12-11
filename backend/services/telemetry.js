const { AsyncLocalStorage } = require("node:async_hooks");
const { randomUUID } = require("node:crypto");
const { Registry, Counter, Gauge, Histogram } = require("prom-client");
const registry = new Registry();
const context = new AsyncLocalStorage();
const metric = (Type, name, help, labels = []) => new Type({ name:"campusmart_" + name, help, labelNames:labels, registers:[registry] });
const active = metric(Gauge,"active_requests","Active HTTP requests");
const http = metric(Histogram,"http_seconds","HTTP response time",["method","route","status"]);
const ai = metric(Histogram,"ai_roundtrip_seconds","Internal AI calls including network",["operation"]);
const aiAvailable = metric(Gauge,"ai_available","Last AI call succeeded");
const inference = metric(Histogram,"inference_seconds","Total ONNX runtime per AI call",["operation"]);
const events = metric(Counter,"events_total","Operational event count",["event"]);
const synced = metric(Gauge,"last_sync_seconds","Last successful index synchronization",["operation"]);
function middleware(log) {
  return (req,res,next) => {
    const external = req.get("X-Request-Id");
    req.id = /^[a-f0-9-]{36}$/i.test(external || "") ? external : randomUUID();
    res.set("X-Request-Id",req.id);
    const start = performance.now();
    active.inc();
    res.once("close",() => {
      active.dec();
      const durationMs = Math.round(performance.now() - start);
      const route = typeof req.route?.path === "string" ? req.baseUrl + req.route.path : "unmatched";
      const method = ["GET","POST","PUT","PATCH","DELETE","OPTIONS","HEAD"].includes(req.method) ? req.method : "OTHER";
      http.observe({method,route,status:String(res.statusCode)},durationMs / 1000);
      if (res.statusCode === 409 && route === "/api/orders/:productId") events.inc({event:"reservation_conflict"});
      if (res.statusCode >= 400 && ["/api/payments/webhook","/api/orders/signature/:orderId"].includes(route)) events.inc({event:"payment_verification_failure"});
      log("info","request_finished",{requestId:req.id,method,status:res.statusCode,route,durationMs});
    });
    context.run(req.id,next);
  };
}
module.exports = { registry, context, middleware, ai, inference, aiAvailable, events, synced };
