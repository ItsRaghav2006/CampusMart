import { useCallback, useContext, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { io } from "socket.io-client";
import api from "../api/axios";
import { AuthContext } from "../context/auth";
import { useRequestEffect } from "../api/useRequestEffect";

const money = minor => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(minor / 100);
const localDemo = import.meta.env.DEV && import.meta.env.VITE_LOCAL_MOCK_PAYMENTS === "true" &&
  ["localhost", "127.0.0.1"].includes(window.location.hostname);
function useClock() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
function Countdown({ expires }) {
  const now = useClock();
  const seconds = Math.max(0, Math.ceil((Date.parse(expires) - now) / 1000));
  return <span>{seconds ? Math.floor(seconds / 60) + "m " + seconds % 60 + "s to confirm" : "Checkout expired"}</span>;
}
async function sandbox(order, run, refresh) {
  if (localDemo) {
    if (window.confirm("Simulate a successful payment of " + money(order.totalMinor) + " in this local demo?")) {
      await api.post("/orders/sandbox/" + order._id);
    }
    return;
  }
  if (!window.Razorpay) {
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = resolve;
      script.onerror = () => reject(new Error("Could not load sandbox checkout"));
      document.head.appendChild(script);
    });
  }
  const { data } = await api.post("/orders/sandbox/" + order._id);
  new window.Razorpay({ ...data, name: "CampusMart sandbox", handler: result => run(() => api.post("/orders/signature/" + order._id, result)),
    modal: { ondismiss: refresh } }).open();
}

function OrderCard({ order, side, locations, run, refresh, busy }) {
  const now = useClock();
  const [code, setCode] = useState("");
  const [issued, setIssued] = useState(null);
  const [time, setTime] = useState("");
  const [place, setPlace] = useState("");
  const [reason, setReason] = useState("condition");
  const [notes, setNotes] = useState("");
  const [cancelReason, setCancelReason] = useState("changed_plans");
  const [rating, setRating] = useState(5);
  const buyer = side === "buyer";
  const id = order._id;
  const call = (action, body = {}) => run(() => api.post("/orders/" + action + "/" + id, body));
  const confirmAction = (label, callback) => { if (window.confirm(label)) callback(); };
  const allocated = order.reservation === "allocated";
  const open = order.dispute?.status === "open";
  const paid = ["Paid", "Mutual"].includes(order.payment_status);
  return <fieldset className="glass-panel mb-4" disabled={busy}>
    <legend>{order.product?.product_name || "Listing"} · {money(order.totalMinor ?? Math.round(order.price * 100))}</legend>
    <p>{side} · {order.order_status} · {order.fulfillment || "Legacy order"} · {order.delivery || "pickup"}</p>
    <p>Payment · {order.method || "Choose at checkout"} · {order.payment_status === "Mutual" ? "Confirmed by both participants" : order.payment_status}</p>
    {order.feeMinor > 0 && <p>Includes delivery fee {money(order.feeMinor)}</p>}
    {order.reservation === "held" && <><Countdown expires={order.expiresAt} /> {buyer && <>
      {["cash", "upi"].map(method => <button key={method} onClick={() => confirmAction("Confirm " + method + " at handover?", () => call("confirm", { method }))}>{method.toUpperCase()} at handover</button>)}
      <button onClick={() => run(() => sandbox(order, run, refresh))}>{localDemo ? "Simulate local payment" : "Razorpay test checkout"}</button></>}</>}
    {allocated && !open && side !== "admin" && <>
      <form onSubmit={e => { e.preventDefault(); call("propose", { location: place, time: new Date(time).toISOString() }); }}>
        <label>Public handover location<select value={place} onChange={e => setPlace(e.target.value)} required><option value="">Select location</option>{locations.map(p => <option key={p._id} value={p._id}>{p.campus} · {p.name}</option>)}</select></label>
        <label>Local handover time<input type="datetime-local" required value={time} onChange={e => setTime(e.target.value)} /></label>
        <button>Propose schedule</button>
      </form>
      {order.schedule?.time && <p>{order.schedule.name} · {new Date(order.schedule.time).toLocaleString()}</p>}
      {order.fulfillment === "proposed" && order.schedule.proposer !== (buyer ? order.buyer : order.seller) &&
        <><button onClick={() => call("accept")}>Accept time</button><button onClick={() => call("reject")}>Reject time</button></>}
      {!buyer && order.fulfillment === "scheduled" && <button onClick={() => call("ready")}>Ready for handover</button>}
      {["scheduled","ready"].includes(order.fulfillment) && Date.parse(order.schedule.time) < now && <button onClick={() => call("missed")}>Report missed pickup</button>}
      {order.fulfillment === "ready" && <>
        {["cash","upi"].includes(order.method) && !paid && <button onClick={() => confirmAction("Record your own payment confirmation?", () => call("offline"))}>{buyer ? "I paid the seller" : "I received payment"}</button>}
        {paid && buyer && <><p>Inspect the product before sharing your code. It records your acceptance of handover.</p>
          <button onClick={() => run(async () => { const r = await api.post("/orders/issue/" + id); setIssued({ value: r.data.code, expires: Date.now() + 300000 }); })}>Request handover code</button>
          {issued && issued.expires > now && <output>{issued.value}</output>}</>}
        {paid && !buyer && <form onSubmit={e => { e.preventDefault(); confirmAction("Complete this handover?", () => call("handover", { code })); }}>
          <label>Buyer’s handover code<input required pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value)} /></label><button>Verify handover</button></form>}
      </>}
    </>}
    {["held","allocated"].includes(order.reservation) && !open && ["Pending","Failed","Paid","Refunded"].includes(order.payment_status) && side !== "admin" &&
      <><label>Cancellation reason<select value={cancelReason} onChange={e => setCancelReason(e.target.value)}>
        {["changed_plans","unavailable","missed_pickup","condition","payment","handover"].map(value => <option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}
      </select></label><button onClick={() => confirmAction(order.payment_status === "Paid" ? "Request refund review? Inventory stays allocated." : "Cancel and release this listing?", () => run(() => api.put("/orders/cancel/" + id, { reason: cancelReason })))}>Cancel order</button></>}
    {order.cancellationReason && <p>Cancellation reason · {order.cancellationReason.replaceAll("_", " ")}</p>}
    {(allocated || order.reservation === "fulfilled" || order.payment_status === "RefundRequired") && <details><summary>Dispute {order.dispute?.status || ""}</summary>
      <p>{order.dispute?.reason} {order.dispute?.description} {order.dispute?.resolution}</p>
      {side !== "admin" && !open && <select value={reason} onChange={e => setReason(e.target.value)}>{["condition","payment","handover","missed_pickup","unavailable"].map(x => <option key={x}>{x}</option>)}</select>}
      <label>Notes<textarea value={notes} onChange={e => setNotes(e.target.value)} /></label>
      {side === "admin" && open ? <button onClick={() => call("resolve", { notes })}>Resolve dispute</button> : side !== "admin" && !open && <button onClick={() => call("dispute", { reason, description: notes })}>Open dispute</button>}
    </details>}
    {order.reservation === "fulfilled" && side !== "admin" && <form onSubmit={e => { e.preventDefault(); run(() => api.post("/market/reviews/" + id, { rating: Number(rating), text: notes })); }}>
      <label>Rating<input type="number" min="1" max="5" value={rating} onChange={e => setRating(e.target.value)} /></label><label>Review<textarea value={notes} onChange={e => setNotes(e.target.value)} /></label><button>Publish review</button></form>}
  </fieldset>;
}

function Thread({ thread, user, run, busy, revision }) {
  const now = useClock();
  const [messages, setMessages] = useState([]);
  const [offers, setOffers] = useState([]);
  const [message, setMessage] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const url = "/market/threads/" + thread._id;
  const load = useCallback(async signal => {
    try {
      const [m, o] = await Promise.all([api.get(url + "/messages", { signal }), api.get(url + "/offers", { signal })]);
      setMessages(m.data); setOffers(o.data); setError("");
    } catch { if (!signal?.aborted) setError("Conversation unavailable"); }
  }, [url]);
  useRequestEffect(load, revision);
  const minor = Math.round(Number(amount) * 100);
  return <fieldset disabled={busy} className="glass-panel"><legend>Conversation</legend>
    <Link to={"/product/" + thread.product}>View listing</Link><p role="alert">{error}</p>
    {messages.length > 0 && <button onClick={() => run(async () => {
      const { data } = await api.get(url + "/messages", { params: { before: messages[0]._id } });
      setMessages([...data, ...messages]);
    }, false)}>Earlier messages</button>}
    {messages.map(m => <p key={m._id}><b>{m.sender === user._id ? "You" : "Other student"}</b> {m.text}</p>)}
    <form onSubmit={e => { e.preventDefault(); run(async () => { await api.post(url + "/messages", { text: message }); setMessage(""); }); }}>
      <label>Message<input required maxLength={1500} value={message} onChange={e => setMessage(e.target.value)} /></label><button>Send</button></form>
    <label>Offer or counteroffer (₹)<input type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} /></label>
    {thread.buyer === user._id && <button disabled={minor <= 0} onClick={() => run(() => api.post(url + "/offers", { minor }))}>Submit offer</button>}
    {offers.map(o => <p key={o._id}>{money(o.minor)} · {Date.parse(o.expires) <= now && o.status === "open" ? "expired" : o.status}{" "}
      {o.status === "open" && Date.parse(o.expires) > now && (o.proposer === user._id ? ["cancel"] : ["accept","reject","counter"]).map(action =>
        <button key={action} onClick={() => run(() => api.post("/market/offers/" + o._id, { action, ...(action === "counter" && { minor }) }))}>{action}</button>)}
      {o.status === "accepted" && thread.buyer === user._id && <button onClick={() => run(() => api.post("/orders/" + thread.product, { offer: o._id, requestKey: crypto.randomUUID() }))}>Reserve at this price</button>}
    </p>)}
  </fieldset>;
}

export default function Commerce() {
  const { user } = useContext(AuthContext);
  const [data, setData] = useState(null);
  const [tab, setTab] = useState(window.location.hash === "#messages" ? "Messages" : "Orders");
  const [thread, setThread] = useState(null);
  const [pages, setPages] = useState({});
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(() => setRevision(n => n + 1), []);
  useEffect(() => {
    const socket = io(new URL(api.defaults.baseURL, window.location.origin).origin, { auth: { token: localStorage.getItem("token") } });
    socket.on("connect", refresh); socket.on("notice", refresh);
    const timer = setInterval(refresh, 30000);
    return () => { clearInterval(timer); socket.disconnect(); };
  }, [refresh]);
  const load = useCallback(async signal => {
    try {
      const paths = ["/orders/my-orders","/orders/seller-orders","/orders/locations","/orders/notifications","/market/wishlist","/market/threads"];
      if (user.role === "admin") paths.push("/orders/admin/all","/market/reported","/orders/locations/admin/all","/orders/payment-review");
      const responses = await Promise.all(paths.map((path, i) => api.get(path, { signal, params: { before: pages[i]?.at(-1) } })));
      setData(responses.map(r => r.data));
    } catch (e) { if (!signal?.aborted) setError(e.response?.data?.message || "Could not load marketplace"); }
  }, [user.role, pages]);
  useRequestEffect(load, revision);
  async function run(fn, reload = true) {
    if (busy) return;
    setBusy(true); setError("");
    try { await fn(); if (reload) refresh(); } catch (e) { setError(e.response?.data?.message || e.message); }
    finally { setBusy(false); }
  }
  const tabs = ["Orders","Messages","Wishlist","Notifications", ...(user.role === "admin" ? ["Administration"] : [])];
  const pageIndex = { Messages: 5, Wishlist: 4, Notifications: 3 }[tab];
  const rows = pageIndex === 3 ? data?.[3].items : data?.[pageIndex];
  return <section className="container"><h2>Campus marketplace</h2>
    <nav className="flex gap-2" style={{ flexWrap: "wrap" }}>{tabs.map(t => <button key={t} onClick={() => setTab(t)}>{t}{t === "Notifications" && data ? " (" + data[3].unread + ")" : ""}</button>)}</nav>
    {error && <p role="alert">{error}</p>}
    {!data ? <p>Loading marketplace…</p> : <>
      {tab === "Orders" && <>{!data[0].length && !data[1].length && <p>No orders yet.</p>}{[0,1].map(i => data[i].map(o => <OrderCard key={o._id} order={o} locations={data[2]} side={i ? "seller" : "buyer"} {...{ busy, run, refresh }} />))}</>}
      {tab === "Messages" && <>{!data[5].length && <p>Start a conversation from a listing.</p>}{data[5].map(t => <button key={t._id} onClick={() => setThread(t)}>Listing {t.product.slice(-6)} · {t.unread} unread</button>)}{thread && <Thread key={thread._id} {...{ thread, user, run, busy, revision }} />}</>}
      {tab === "Wishlist" && <>{!data[4].length && <p>No saved listings.</p>}{data[4].map(w => <p key={w._id}>{w.product ? <Link to={"/product/" + w.product._id}>{w.product.product_name} · {w.product.availability}</Link> : "Listing unavailable"} <button disabled={busy} onClick={() => run(() => api.delete("/market/wishlist/" + w.productId))}>Remove</button></p>)}</>}
      {tab === "Notifications" && <><button disabled={busy} onClick={() => run(() => api.put("/orders/notifications/read-all"))}>Mark all read</button>
        {data[3].items.map(n => <p key={n._id}>{n.event.replaceAll("_"," ")} · {new Date(n.createdAt).toLocaleString()} {!n.read && <button disabled={busy} onClick={() => run(() => api.put("/orders/notifications/" + n._id))}>Mark read</button>}</p>)}</>}
      {tab === "Administration" && <><form onSubmit={e => { e.preventDefault(); const body = Object.fromEntries(new FormData(e.currentTarget)); run(() => api.post("/orders/locations/new", body)); }}>
        <label>Campus<input name="campus" required /></label><label>Public pickup location<input name="name" list="example-pickup" required /></label>
        <datalist id="example-pickup">{["College entrance","Library entrance","Canteen","Student common area"].map(name => <option key={name} value={name} />)}</datalist><label>Hours<input name="hours" /></label><label>Description<input name="description" /></label><button disabled={busy}>Add location</button></form>
        {data[8].map(p => <details key={p._id}><summary>{p.campus} · {p.name} ({p.active ? "active" : "inactive"})</summary>
          <form onSubmit={e => { e.preventDefault(); const body = Object.fromEntries(new FormData(e.currentTarget)); run(() => api.put("/orders/locations/" + p._id, body)); }}>
          {["campus","name","description","hours"].map(key => <label key={key}>{key}<input name={key} required={["campus","name"].includes(key)} defaultValue={p[key]} /></label>)}<button disabled={busy}>Update location</button></form>
          <button disabled={busy} onClick={() => run(() => api.put("/orders/locations/" + p._id, { active: !p.active }))}>{p.active ? "Deactivate" : "Activate"}</button></details>)}
        {data[9].map(event => <p key={event._id}>Payment review · {event.outcome} · order {event.order}</p>)}
        {data[6].filter(o => o.providerOrder).map(o => <p key={o._id}>Sandbox order {o._id} · {o.payment_status} <button disabled={busy} onClick={() => run(() => api.post("/orders/reconcile/" + o._id))}>Check provider status</button></p>)}
        {data[6].filter(o => o.dispute?.status === "open" || o.payment_status === "RefundRequired").map(o => <OrderCard key={o._id} side="admin" order={o} locations={data[2]} {...{ busy, run, refresh }} />)}
        {data[7].map(r => <p key={r._id}>{r.text} {[true,false].map(hidden => <button key={String(hidden)} onClick={() => run(() => api.put("/market/reviews/" + r._id + "/moderate", { hidden }))}>{hidden ? "Hide" : "Keep"} review</button>)}</p>)}</>}
      {pages[pageIndex]?.length > 0 && <button onClick={() => setPages(p => ({ ...p, [pageIndex]: p[pageIndex].slice(0,-1) }))}>Newer page</button>}
      {rows?.length === 30 && <button onClick={() => setPages(p => ({ ...p, [pageIndex]: [...(p[pageIndex] || []), rows.at(-1)._id] }))}>Older page</button>}
    </>}
  </section>;
}
