import {formatPrice} from "../formatPrice";
import {PageHeading} from "../components/Workspace";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useLocation } from "react-router-dom";
import NoticePreferences from "../components/NoticePreferences";
import api, {assetUrl} from "../api/axios";
import { AuthContext } from "../context/auth";
import { useRequestEffect } from "../api/useRequestEffect";

const money = minor => formatPrice(minor / 100);
function relativeTime(date) {
  const minutes = Math.round((Date.parse(date)-Date.now())/60000);
  const format = new Intl.RelativeTimeFormat(undefined,{numeric:"auto"});
  if (Math.abs(minutes)<60) return format.format(minutes,"minute");
  if (Math.abs(minutes)<1440) return format.format(Math.round(minutes/60),"hour");
  return format.format(Math.round(minutes/1440),"day");
}
const noticeTitles = {
  reserved:"Listing reserved", confirmed:"Order confirmed", captured:"Payment verified",
  offline:"Offline payment update", propose:"New handover time proposed", accept:"Handover time accepted",
  reject:"Handover time declined", ready:"Ready for handover", missed:"Missed handover reported",
  handover:"Handover complete", message:"New message", offer:"New price offer", offer_counter:"Counteroffer received",
  offer_accept:"Offer accepted", offer_reject:"Offer declined", dispute:"Dispute opened", resolve:"Dispute resolved",
  dispute_review:"Dispute awaiting review", wishlist_price_drop:"Wishlist price dropped", wishlist_available:"Wishlist listing available"
};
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

function OrderCard({ order, side, locations, run, refresh, busy, focused }) {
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
  return <fieldset className="order-card workspace-surface" disabled={busy}>
    <legend>{order.product?.product_name || "Listing"} · {money(order.totalMinor ?? Math.round(order.price * 100))}</legend>
    <div className="order-summary">{order.product?.image && <img className="listing-thumb" src={assetUrl(order.product.image)} alt=""/>}
      <div><p><strong>{side}</strong> &middot; {order.order_status} &middot; {order.fulfillment?.replaceAll("_"," ") || "Legacy order"} &middot; {order.delivery || "pickup"}</p>
      <small>Order {id.slice(-8)}{order.createdAt && <> &middot; <time dateTime={order.createdAt}>{new Date(order.createdAt).toLocaleDateString()}</time></>}</small></div>
      {!focused && side!=="admin" && <Link className="utility-button" to={"/commerce?order="+id}>View order</Link>}
    </div>
    {order.reservation&&<ol className="order-timeline" aria-label="Order progress">
      {["held","allocated","fulfilled"].includes(order.reservation)?["Reserved","Confirmed","Handed over"].map((step,i)=><li key={step} data-current={["held","allocated","fulfilled"].indexOf(order.reservation)===i}>{step}</li>):<li data-current="true">{order.order_status}</li>}
    </ol>}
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
      <details className="order-secondary"><summary>Cancellation options</summary><div className="inline-actions"><label>Cancellation reason<select value={cancelReason} onChange={e => setCancelReason(e.target.value)}>
        {["changed_plans","unavailable","missed_pickup","condition","payment","handover"].map(value => <option key={value} value={value}>{value.replaceAll("_"," ")}</option>)}
      </select></label><button onClick={() => confirmAction(order.payment_status === "Paid" ? "Request refund review? Inventory stays allocated." : "Cancel and release this listing?", () => run(() => api.put("/orders/cancel/" + id, { reason: cancelReason })))}>Cancel order</button></div></details>}
    {order.cancellationReason && <p>Cancellation reason · {order.cancellationReason.replaceAll("_", " ")}</p>}
    {(allocated || order.reservation === "fulfilled" || order.payment_status === "RefundRequired") && <details><summary>Dispute {order.dispute?.status || ""}</summary>
      <p>{order.dispute?.reason} {order.dispute?.description} {order.dispute?.resolution}</p>
      {side !== "admin" && !open && <select aria-label="Dispute reason" value={reason} onChange={e => setReason(e.target.value)}>{["condition","payment","handover","missed_pickup","unavailable"].map(x => <option key={x}>{x}</option>)}</select>}
      <label>Notes<textarea value={notes} onChange={e => setNotes(e.target.value)} /></label>
      {side === "admin" && open ? <button onClick={() => call("resolve", { notes })}>Resolve dispute</button> : side !== "admin" && !open && <button onClick={() => call("dispute", { reason, description: notes })}>Open dispute</button>}
    </details>}
    {order.reservation === "fulfilled" && side !== "admin" && <form onSubmit={e => { e.preventDefault(); run(() => api.post("/market/reviews/" + id, { rating: Number(rating), text: notes })); }}>
      <fieldset className="star-rating"><legend>Your rating</legend>{[1,2,3,4,5].map(n=><label key={n}><input type="radio" name={"rating-"+id} value={n} checked={rating===n} onChange={()=>setRating(n)} aria-label={n+" stars"}/><span aria-hidden="true">{n<=rating?"\u2605":"\u2606"}</span></label>)}</fieldset><label>Review<textarea value={notes} onChange={e => setNotes(e.target.value)} /></label><button>Publish review</button></form>}
  </fieldset>;
}

function Thread({ thread, user, run, busy, revision }) {
  const now = useClock();
  const historyRef=useRef(null);
  const keepBottom=useRef(true);
  const [hasEarlier,setHasEarlier] = useState(false);
  const [messages, setMessages] = useState([]);
  const [offers, setOffers] = useState([]);
  const [message, setMessage] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const retry = useRef(new Map());
  async function submitOnce(path,body) {
    const signature = JSON.stringify([path,body]);
    const key = retry.current.get(signature) || crypto.randomUUID();
    retry.current.set(signature,key);
    await api.post(path,{...body,requestKey:key});
    retry.current.delete(signature);
  }
  const url = "/market/threads/" + thread._id;
  const load = useCallback(async signal => {
    try {
      const [m, o] = await Promise.all([api.get(url + "/messages", { signal }), api.get(url + "/offers", { signal })]);
      setHasEarlier(m.data.length===40); setMessages(m.data); setOffers(o.data); setError("");
    } catch { if (!signal?.aborted) setError("Conversation unavailable"); }
  }, [url]);
  useRequestEffect(load, revision);
  useEffect(()=>{const log=historyRef.current;if(log&&keepBottom.current)log.scrollTop=log.scrollHeight;},[messages]);
  const minor = Math.round(Number(amount) * 100);
  return <fieldset disabled={busy} className="workspace-surface conversation-thread"><legend className="visually-hidden">Conversation</legend>
    <header className="thread-heading"><strong>{thread.partnerName}</strong><div>{thread.product && <Link to={"/product/"+thread.product}>{thread.listing?.product_name || "View listing"}</Link>}{thread.listing && <> &middot; {money(thread.listing.price*100)}</>}</div></header>
    {error && <p role="alert">{error}</p>}
    {hasEarlier && <button onClick={() => run(async () => {
      const { data } = await api.get(url + "/messages", { params: { before: messages[0]._id } });
      keepBottom.current=false;setHasEarlier(data.length===40);setMessages([...data, ...messages]);
    }, false)}>Earlier messages</button>}
    <div className="message-history" ref={historyRef} tabIndex={0} onScroll={e=>{const log=e.currentTarget;keepBottom.current=log.scrollHeight-log.scrollTop-log.clientHeight<48;}} role="log" aria-label="Conversation messages">{!messages.length && <p className="thread-empty">No messages yet. Use the composer to start.</p>}{messages.map(m => <p className={m.sender===user._id?"own-message":""} key={m._id}><b>{m.sender === user._id ? "You" : thread.partnerName}</b> {m.text} <time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleString()}</time></p>)}</div>
    <form className="message-composer" onSubmit={e => { e.preventDefault(); keepBottom.current=true; run(async () => { await submitOnce(url + "/messages", { text: message }); setMessage(""); }); }}>
      <label>Message<input required maxLength={1500} value={message} onChange={e => setMessage(e.target.value)} /></label><button>Send</button></form>
    {(thread.buyer===user._id || offers.some(o=>o.status==="open" && Date.parse(o.expires)>now && o.proposer!==user._id)) && <div className="negotiation-controls"><label>Offer or counteroffer (₹)<input id="offer-amount" type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} /></label>
    {thread.buyer === user._id && <button disabled={minor <= 0} onClick={() => run(() => submitOnce(url + "/offers", { minor }))}>Submit offer</button>}</div>}
    {offers.map(o => <article className="offer-card" key={o._id}><strong>Price offer</strong><p>{money(o.minor)} · {Date.parse(o.expires) <= now && o.status === "open" ? "expired" : o.status}{" "}
      {o.status === "open" && Date.parse(o.expires) > now && (o.proposer === user._id ? ["cancel"] : ["accept","reject","counter"]).map(action =>
        <button key={action} onClick={() => run(() => submitOnce("/market/offers/" + o._id, { action, ...(action === "counter" && { minor }) }))}>{action}</button>)}
      {o.status === "accepted" && user.role === "student" && thread.buyer === user._id && <button onClick={() => run(() => api.post("/orders/" + thread.product, { offer: o._id, requestKey: crypto.randomUUID() }))}>Reserve at this price</button>}
    </p><small>Expires <time dateTime={o.expires}>{new Date(o.expires).toLocaleString()}</time></small></article>)}
  </fieldset>;
}

export default function Commerce() {
  const location=useLocation();
  const query=new URLSearchParams(location.search);
  if (location.hash==="#administration") return <Navigate replace to="/admin/operations"/>;
  return <CommerceWorkspace key={location.key} hash={location.pathname==="/admin/operations"?"#administration":location.hash} threadId={query.get("thread")} focusedOrder={query.get("order")} />;
}
function CommerceWorkspace({hash,threadId,focusedOrder}) {
  const { user } = useContext(AuthContext);
  const [data, setData] = useState(null);
  const navigate = useNavigate();
  const tab = ({ "#messages":"Messages","#wishlist":"Wishlist","#notifications":"Notifications","#administration":"Administration" })[hash] || "Orders";
  const [threadQuery,setThreadQuery] = useState("");
  const [orderView,setOrderView]=useState("all");
  const [operation,setOperation]=useState("locations");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [pages, setPages] = useState({});
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(() => setRevision(n => n + 1), []);
  useEffect(() => {
    window.addEventListener("campusmart:notice", refresh);
    const timer = setInterval(refresh, 60000);
    return () => { clearInterval(timer); window.removeEventListener("campusmart:notice", refresh); };
  }, [refresh]);
  const load = useCallback(async signal => {
    try {
      const paths = ["/orders/my-orders","/orders/seller-orders","/orders/locations","/orders/notifications","/market/wishlist","/market/threads"];
      if (user.role === "admin") paths.push("/orders/admin/all","/market/reported","/orders/locations/admin/all","/orders/payment-review");
      const responses = await Promise.all(paths.map((path, i) => api.get(path, { signal, params: { before: pages[i]?.at(-1) } })));
      if (threadId && !responses[5].data.some(t=>t._id===threadId)) {
        const selected = await api.get("/market/threads/"+threadId,{signal});
        responses[5].data.unshift(selected.data);
      }
      setData(responses.map(r => r.data));
    } catch (e) { if (!signal?.aborted) setError(e.response?.data?.message || "Could not load marketplace"); }
  }, [user.role, pages, threadId]);
  useRequestEffect(load, revision);
  async function run(fn, reload = true) {
    if (busy) return;
    setBusy(true); setError("");
    try { await fn(); if (reload) refresh(); } catch (e) { setError(e.response?.data?.message || e.message); }
    finally { setBusy(false); }
  }
  const tabs = ["Orders","Messages","Wishlist","Notifications"];
  const pageIndex = { Messages: 5, Wishlist: 4, Notifications: 3 }[tab];
  const rows = pageIndex === 3 ? data?.[3].items : data?.[pageIndex];
  const selectedThread=data?.[5].find(t=>t._id===threadId) || (!threadId && data?.[5][0]);
  return <main className="workspace-page workspace commerce-workspace"><PageHeading title={tab==="Administration"?"Fulfillment operations":tab}/>
    {tab!=="Administration" && <nav className="filter-chips workspace-tabs" aria-label="Marketplace activity">{tabs.map(t => <button aria-pressed={tab===t} key={t} onClick={() => navigate(t === "Orders" ? "/commerce" : "/commerce#"+t.toLowerCase())}>{t}{t === "Notifications" && data ? " (" + data[3].unread + ")" : ""}</button>)}</nav>}
    {error && <p role="alert">{error}</p>}
    {!data ? <p>Loading marketplace…</p> : <>
      {tab === "Orders" && <>
        {focusedOrder ? <Link className="back-link" to="/commerce">See all orders</Link> : <div className="workspace-toolbar"><label>Show orders<select value={orderView} onChange={e=>setOrderView(e.target.value)}><option value="all">All activity</option><option value="buyer">Purchases</option><option value="seller">Sales</option></select></label></div>}
        {![0,1].some(i=>data[i].some(o=>focusedOrder ? o._id===focusedOrder : orderView==="all"||orderView===(i?"seller":"buyer"))) && <p role="status">No orders to show.</p>}
        {[0,1].map(i=>data[i].filter(o=>focusedOrder ? o._id===focusedOrder : orderView==="all"||orderView===(i?"seller":"buyer")).map(o=><OrderCard key={o._id} order={o} locations={data[2]} side={i?"seller":"buyer"} focused={!!focusedOrder} {...{busy,run,refresh}}/>))}
      </>}
      {tab === "Messages" && <div className="message-workspace"><div className="message-list"><label>Find a conversation<input type="search" value={threadQuery} onChange={e=>setThreadQuery(e.target.value)} /></label>{!data[5].length && <p>Start a conversation from a listing.</p>}{data[5].filter(t=>(t.partnerName+" "+(t.listing?.product_name||"")).toLowerCase().includes(threadQuery.toLowerCase())).map(t => <Link className="thread-link" aria-current={selectedThread?._id===t._id?"page":undefined} key={t._id} to={"/commerce?thread="+t._id+"#messages"}><strong>{t.partnerName}</strong>{t.listing?.image && <img className="thread-thumb" src={assetUrl(t.listing.image)} alt=""/>}<span>{t.listing?.product_name || "Unavailable listing"}</span><small>{t.preview || "Conversation started"} &middot; {t.unread} unread</small>{t.lastMessageAt && <time dateTime={t.lastMessageAt}>{new Date(t.lastMessageAt).toLocaleDateString()}</time>}</Link>)}</div>{selectedThread && <Thread key={selectedThread._id} thread={selectedThread} {...{ user, run, busy, revision }} />}</div>}
      {tab === "Wishlist" && <>{!data[4].length && <p>No saved listings.</p>}{data[4].map(w => <article className="saved-row" key={w._id}>{w.product?.image && <img alt="" src={assetUrl(w.product.image)}/>}<div>{w.product ? <Link to={"/product/" + w.product._id}>{w.product.product_name} · {w.product.availability}</Link> : "Listing unavailable"}{w.product && <p>{money(w.product.price*100)} &middot; {w.product.product_condition} &middot; {w.product.meeting_location}</p>}</div><button disabled={busy} onClick={() => run(() => api.delete("/market/wishlist/" + w.productId))}>Remove</button></article>)}</>}
      {tab === "Notifications" && <><details className="notice-preferences"><summary>Notification preferences</summary><NoticePreferences /></details><div className="notice-toolbar"><label><input type="checkbox" checked={unreadOnly} onChange={e=>setUnreadOnly(e.target.checked)} />Unread only</label>{!data[3].items.length && <p>No notifications yet.</p>}<button disabled={busy} onClick={() => run(() => api.put("/orders/notifications/read-all").then(() => window.dispatchEvent(new Event("campusmart:notice-read"))))}>Mark all read</button></div>
        {unreadOnly && !data[3].items.some(n=>!n.read) && <p role="status">No unread notifications.</p>}
        {data[3].items.filter(n=>!unreadOnly||!n.read).map(n => <div className="notice-row" data-unread={!n.read} key={n._id}><span aria-hidden="true" className="notice-icon">{n.event==="message"?"\u2709":n.event.startsWith("offer")?"\u2194":"\u2022"}</span><strong>{noticeTitles[n.event] || n.event.replaceAll("_"," ")}</strong><time title={new Date(n.createdAt).toLocaleString()} dateTime={n.createdAt}>{relativeTime(n.createdAt)}</time>
          {!n.read && <span className="visually-hidden">Unread</span>}{n.audience==="admin"?<Link to="/commerce#administration">Review dispute</Link>:n.order?<Link to={"/commerce?order="+n.order}>View order</Link>:n.product?<Link to={"/product/"+n.product}>View listing</Link>:n.event==="message"||n.event.startsWith("offer")?<Link to={n.thread?"/commerce?thread="+n.thread+"#messages":"/commerce#messages"}>Open messages</Link>:null}
          {!n.read && <button disabled={busy} onClick={() => run(() => api.put("/orders/notifications/" + n._id).then(() => window.dispatchEvent(new Event("campusmart:notice-read"))))}>Mark read</button>}</div>)}</>}
      {tab === "Administration" && <><div className="workspace-toolbar"><label>Manage<select value={operation} onChange={e=>setOperation(e.target.value)}><option value="locations">Pickup locations</option><option value="payments">Payment reconciliation</option><option value="disputes">Disputes and reported reviews</option></select></label></div>
        {operation==="locations" && <section className="workspace-surface"><h2>Pickup locations</h2><form onSubmit={e => { e.preventDefault(); const body = Object.fromEntries(new FormData(e.currentTarget)); run(() => api.post("/orders/locations/new", body)); }}>
        <label>Campus<input name="campus" required /></label><label>Public pickup location<input name="name" list="example-pickup" required /></label>
        <datalist id="example-pickup">{["College entrance","Library entrance","Canteen","Student common area"].map(name => <option key={name} value={name} />)}</datalist><label>Hours<input name="hours" /></label><label>Description<input name="description" /></label><button disabled={busy}>Add location</button></form>
        {data[8].map(p => <details key={p._id}><summary>{p.campus} · {p.name} ({p.active ? "active" : "inactive"})</summary>
          <form onSubmit={e => { e.preventDefault(); const body = Object.fromEntries(new FormData(e.currentTarget)); run(() => api.put("/orders/locations/" + p._id, body)); }}>
          {["campus","name","description","hours"].map(key => <label key={key}>{key}<input name={key} required={["campus","name"].includes(key)} defaultValue={p[key]} /></label>)}<button disabled={busy}>Update location</button></form>
          <button disabled={busy} onClick={() => run(() => api.put("/orders/locations/" + p._id, { active: !p.active }))}>{p.active ? "Deactivate" : "Activate"}</button></details>)}</section>}
        {operation==="payments" && <section className="workspace-surface"><h2>Payment reconciliation</h2>
        {data[9].map(event => <p key={event._id}>Payment review · {event.outcome} · order {event.order}</p>)}
        {data[6].filter(o => o.providerOrder).map(o => <p key={o._id}>Sandbox order {o._id} · {o.payment_status} <button disabled={busy} onClick={() => run(() => api.post("/orders/reconcile/" + o._id))}>Check provider status</button></p>)}{!data[9].length && !data[6].some(o=>o.providerOrder) && <p>No provider transactions to reconcile.</p>}</section>}
        {operation==="disputes" && <section><h2>Disputes and reported reviews</h2>
        {data[6].filter(o => o.dispute?.status === "open" || o.payment_status === "RefundRequired").map(o => <OrderCard key={o._id} side="admin" order={o} locations={data[2]} {...{ busy, run, refresh }} />)}
        {data[7].map(r => <p key={r._id}>{r.text} {[true,false].map(hidden => <button key={String(hidden)} onClick={() => run(() => api.put("/market/reviews/" + r._id + "/moderate", { hidden }))}>{hidden ? "Hide" : "Keep"} review</button>)}</p>)}{!data[7].length && !data[6].some(o=>o.dispute?.status==="open"||o.payment_status==="RefundRequired") && <p>No cases awaiting review.</p>}</section>}</>}
      {pages[pageIndex]?.length > 0 && <button onClick={() => setPages(p => ({ ...p, [pageIndex]: p[pageIndex].slice(0,-1) }))}>Newer page</button>}
      {rows?.length === 30 && <button onClick={() => setPages(p => ({ ...p, [pageIndex]: [...(p[pageIndex] || []), rows.at(-1)._id] }))}>Older page</button>}
    </>}
  </main>;
}
