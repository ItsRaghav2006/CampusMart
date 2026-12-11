import {formatPrice} from "../formatPrice";
import { useContext, useEffect, useState } from "react";
import { Link,Navigate,useLocation } from "react-router-dom";
import { AuthContext } from "../context/auth";
import {PageHeading} from "../components/Workspace";
import api from "../api/axios";
import {useQuery} from "../api/useQuery";
import {Icon, ProductGrid} from "../components/Marketplace";

function useAction() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function run(fn) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(
        e.response?.data?.message || "Request failed. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return { busy, run, error };
}
function Cards({ items, select, selected = [] }) {
  return items.map((p) => (
    <p key={p._id}>
      {select && (
        <input
          aria-label={"Select " + p.product_name}
          type="checkbox"
          checked={selected.includes(p._id)}
          onChange={() => select(p._id)}
        />
      )}{" "}
      <Link to={"/product/" + p._id}>{p.product_name}</Link> · ₹{p.price} ·{" "}
      {p.product_condition}
    </p>
  ));
}
function Shopping() {
  const { busy, run, error } = useAction(),
    [turns, setTurns] = useState([]),
    [message, setMessage] = useState(""),
    [ctx, setCtx] = useState(() => {
      const id = new URLSearchParams(window.location.search).get("listing");
      return { ids: id && /^[a-f0-9]{24}$/i.test(id) ? [id] : [] };
    });
  function ask(question,context=ctx) {
    if (!question.trim()) return;
    run(async () => {
      const {data} = await api.post("/intelligence/assistant",{message:question,context});
      setTurns(prev=>[...prev.slice(-15),{...data,question}]);
      setCtx(data.context);
      setSelected([]);
      setMessage("");
    });
  }
  const suggestions = ["Find a calculator under ₹1,000","Find an operating systems textbook","Recommend products based on my recent interests"];
  const [selected,setSelected] = useState([]);
  const {data:recommended} = useQuery("/discovery/recommend",{surface:"personal"});
  const last = turns.at(-1);
  return <div className="shopping-split assistant-split">
    <section className="shopping-panel conversation-panel">
      <header className="shopping-panel-head">
        <span className="shopping-marker"><Icon name="spark"/></span>
        <div><h2>Conversation</h2></div>
        <button className="shopping-outline" type="button" disabled={busy} onClick={()=>{setTurns([]);setCtx({ids:[]});setMessage("");setSelected([]);}}>New chat</button>
      </header>
      <div className="assistant-transcript" role="log" aria-label="Shopping conversation">
        {!turns.length && <div className="assistant-welcome"><span className="shopping-marker"><Icon name="spark"/></span><div><h3>What are you shopping for?</h3><p>Start with an item, subject or budget.</p><div className="shopping-prompts">{suggestions.map(prompt=><button type="button" className="shopping-outline" disabled={busy} key={prompt} onClick={()=>ask(prompt)}>{prompt}</button>)}</div></div></div>}
        {turns.map((turn,index)=><article className="assistant-exchange" key={index}>
          <p className="assistant-question">{turn.question}</p>
          <div className="assistant-answer">
            <p>{turn.message}</p>
            {turn.context?.max!==undefined && <small>Per-item price limit · ₹{turn.context.max}</small>}
            {!!turn.items.length && <ProductGrid items={turn.items} wishes choice={turn===last ? {selected,onSelect:id=>setSelected(prev=>prev.includes(id)?prev.filter(value=>value!==id):[...prev,id])} : undefined}/>}
          </div>
        </article>)}
        {busy && <p role="status">Searching the marketplace…</p>}
      </div>
      {last?.items.length>1 && <button type="button" className="shopping-outline assistant-compare" disabled={busy} onClick={()=>ask("Compare these",selected.length?{...ctx,ids:selected}:ctx)}>Compare {selected.length?"selected":"these"}</button>}
      {error && <p role="alert" className="assistant-error">{error}</p>}
      <form className="assistant-composer" onSubmit={e=>{e.preventDefault();ask(message);}}>
        <input aria-label="Ask about listings" required maxLength={400} value={message} onChange={e=>setMessage(e.target.value)} placeholder="Ask about a listing, price or comparison…"/>
        <button className="shopping-primary" disabled={busy}>Ask <span aria-hidden="true">↗</span></button>
      </form>
    </section>
    <aside className="shopping-panel assistant-recs">
      <header className="shopping-panel-head"><span className="shopping-marker yellow"><Icon name="tag"/></span><div><h2>Recommended for you</h2><p>Available finds from the marketplace</p></div></header>
      {recommended?.items.length ? <ProductGrid items={recommended.items.slice(0,3)} wishes/> : <p className="shopping-empty">Recommendations appear here as you explore.</p>}
    </aside>
  </div>;
}
function Visual() {
  const { busy, run, error } = useAction(),
    [items, setItems] = useState(null),
    [file,setFile]=useState(null), [sort,setSort]=useState("relevance");
  const cats = useQuery("/categories").data || [];
  const results = items && (sort==="relevance" ? items : [...items].sort((a,b)=>(a.price-b.price)*(sort==="low"?1:-1)));
  const [preview,setPreview]=useState(""), [fileError,setFileError]=useState("");
  function selectFile(next) {
    const invalid = next && (!["image/png","image/jpeg","image/webp"].includes(next.type) || next.size > 3*1024*1024);
    setFileError(invalid ? "Choose a JPEG, PNG or WebP under 3 MiB." : "");
    setPreview(""); setItems(null); setFile(invalid ? null : next);
  }
  useEffect(()=>{
    if(!file)return;
    const url=URL.createObjectURL(file);
    const timer=setTimeout(()=>setPreview(url),0);
    return ()=>{clearTimeout(timer);URL.revokeObjectURL(url);};
  },[file]);
  return (
    <div id="visual" className="shopping-split visual-split">
      <section className="shopping-panel visual-options">
      <header className="shopping-panel-head"><span className="shopping-marker"><Icon name="sliders"/></span><h2>Search options</h2></header>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          if (!file) {setFileError("Choose an image first."); return;}
          data.set("image",file);
          for (const key of ["category", "max"])
            if (!data.get(key)) data.delete(key);
          run(async () =>
            setItems((await api.post("/intelligence/visual", data)).data.items),
          );
        }}
      >
        <div className="visual-upload"><strong>{file?"Uploaded image":"Upload a product image"}</strong>
        {preview&&<div className="visual-file"><img src={preview} alt="Your query image"/><div><strong>{file.name}</strong><small>{Math.ceil(file.size/1024)} KB</small></div><button className="shopping-outline" type="button" onClick={()=>selectFile(null)} aria-label="Remove image">×</button></div>}
        <label className="photo-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();selectFile(e.dataTransfer.files[0]);}}>
          {file?"Replace photo":"Drop a photo or choose a file"}
        <input key={file?.name || "empty"}
          aria-label="Query image"
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={e=>selectFile(e.target.files[0]||null)}
        /></label></div>
        {fileError && <p role="alert">{fileError}</p>}
        <h3>Filters</h3>
        <label>
          Category
          <select name="category">
            <option value="">All</option>
            {cats.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Maximum price (₹)
          <input type="number" min="0" name="max" />
        </label>
        <button className="shopping-yellow" disabled={busy}>
          {busy ? "Working…" : "Find similar images"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      </section>
      <section className="shopping-panel visual-results">
        <header className="shopping-panel-head"><span className="shopping-marker"><Icon name="camera"/></span><div><h2>Search results</h2><p role="status">{results ? results.length+" matching "+(results.length===1?"listing":"listings") : "Results appear after an image search"}</p></div>
          <label className="shopping-sort">Sort by <select value={sort} onChange={e=>setSort(e.target.value)}><option value="relevance">Relevance</option><option value="low">Price low to high</option><option value="high">Price high to low</option></select></label>
        </header>
        {results?.length ? <ProductGrid items={results} wishes/> : <div className="visual-empty"><Icon name="camera"/><p>{results ? "No close image matches. Try another photo or broaden the filters." : "Choose a clear image of the item you want to find."}</p></div>}
      </section>
    </div>
  );
}
export function ListingHelp({ form, setForm, categories, listingId }) {
  const { busy, run, error } = useAction(),
    [draft, setDraft] = useState(null),
    [price, setPrice] = useState(null);
  const input = {
    title: form.product_name,
    description: form.description,
    category: form.category || undefined,
    condition: form.product_condition || undefined,
  };
  return (
    <section>
      <h3>Listing assistance</h3>
      <button
        type="button"
        disabled={busy || !(input.title || input.description)}
        onClick={() =>
          run(async () =>
            setDraft((await api.post("/intelligence/draft", input)).data),
          )
        }
      >
        Prepare suggestions
      </button>
      {draft && (
        <div>
          <p>
            Draft · {draft.mode} · completeness {draft.score}%
          </p>
          {[
            ["product_name", draft.title],
            ["description", draft.description],
            ["category", draft.category],
          ]
            .filter(([, v]) => v)
            .map(([key, val]) => (
              <p key={key}>
                {key === "category"
                  ? categories.find((c) => c._id === val)?.name
                  : val}{" "}
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, [key]: val }))}
                >
                  Use {key}
                </button>
              </p>
            ))}
          <p>Check before publishing · {draft.checklist.join(", ")}</p>
          <p>Search terms · {draft.attributes.join(", ")}</p>
          {draft.missing.length > 0 && (
            <p>Missing · {draft.missing.join(", ")}</p>
          )}
          <button type="button" onClick={() => setDraft(null)}>
            Dismiss suggestions
          </button>
        </div>
      )}
      <button
        type="button"
        disabled={busy || !input.title || !input.category}
        onClick={() =>
          run(async () =>
            setPrice(
              (
                await api.post("/intelligence/price", {
                  title: input.title,
                  category: input.category,
                  condition: input.condition,
                  exclude: listingId,
                })
              ).data,
            ),
          )
        }
      >
        Compare asking prices
      </button>
      {price && (
        <div>
          <p>
            {price.range
              ? "Indicative ₹" +
                price.range.low +
                "–₹" +
                price.range.high +
                " · median ₹" +
                price.range.median
              : "Insufficient comparable listings"}{" "}
            · {price.sampleSize} asking prices · {price.evidence} evidence
          </p>
          <Cards items={price.comparable} />
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
function Analytics() {
  const [days, setDays] = useState(30), [revision, setRevision] = useState(0);
  const {data,error} = useQuery("/intelligence/analytics",{days},0,revision);
  const measures = [
    "views",
    "wishes",
    "unwishes",
    "offers",
    "confirmed",
    "completed",
    "cancelled",
  ];
  function table(rows, key) {
    return (
      <div tabIndex={0} role="region" aria-label={(key==="day"?"Daily activity":"Listing performance")+" table"} style={{ overflowX: "auto" }}>
        <table>
          <thead>
            <tr>
              {[key, ...measures, "Completed value"].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.id || r.day || i}>
                <td>{r[key]}</td>
                {measures.map((k) => (
                  <td key={k}>{r[k]}</td>
                ))}
                <td>₹{r.valueMinor / 100}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return (
    <section>

      <div className="workspace-toolbar"><label>
        Period
        <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
          {[7, 30, 90].map((n) => (
            <option value={n} key={n}>
              {n} days
            </option>
          ))}
        </select>
      </label>
      <button
        onClick={()=>setRevision(n=>n+1)}
      >
        Load analytics
      </button></div>
      {data && (
        <>
          <p>
            {data.active} active listings now · {data.start.slice(0, 10)}{" "}
            through {data.end.slice(0, 10)} UTC
          </p>
          <dl className="analytics-metrics">
            {[["Active listings",data.active],["Views",data.views],["Offers",data.offers],["Completed orders",data.completed],["Completed value",formatPrice(data.valueMinor/100)]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
          {table([{ ...data, title: "All listings" }], "title")}
          <h3>Listing engagement</h3>
          {data.listings.length ? (
            table(data.listings, "title")
          ) : (
            <p>No listings.</p>
          )}
          <h3>Daily activity</h3>
          {data.trends.length>0&&<figure className="engagement-chart" aria-label="Views by day">
            <figcaption>Views by day</figcaption>
            <div>{data.trends.slice(-21).map(row=><span key={row.day} title={row.day+" · "+row.views+" views"} style={{height:Math.max(2,100*row.views/Math.max(1,...data.trends.map(day=>day.views)))+"%"}}/>)}</div>
          </figure>}
          {data.trends.length ? (
            table(data.trends, "day")
          ) : (
            <p>No activity in this period.</p>
          )}
          <p>
            Completed value includes delivery fees. Seller settlement is tracked
            separately by the parties.
          </p>
        </>
      )}
      {error && <p role="alert">Could not load analytics.</p>}
    </section>
  );
}
function Trust() {
  const { busy, run, error } = useAction(),
    [rows, setRows] = useState(null),
    [page, setPage] = useState(1),
    [status, setStatus] = useState("open"),
    [cursor, setCursor] = useState(null),
    [summary, setSummary] = useState("");
  async function load(n) {
    setRows(
      (await api.get("/intelligence/trust", { params: { page: n, status } }))
        .data,
    );
    setPage(n);
  }
  return (
    <section>

      <p>Review signals alongside the listing and its evidence before taking action.</p>
      <button
        disabled={busy}
        onClick={() =>
          run(async () => {
            const { data } = await api.post("/intelligence/trust/scan", {
              after: cursor || undefined,
            });
            setCursor(data.next);
            setSummary(data.scanned + " listings checked");
            await load(1);
          })
        }
      >
        {cursor ? "Scan next batch" : "Scan listings"}
      </button>
      <label>
        Status
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setRows(null);
          }}
        >
          <option>open</option>
          <option>resolved</option>
        </select>
      </label>
      <button disabled={busy} onClick={() => run(() => load(1))}>
        Load reviews
      </button>
      <p>{summary}</p>
      {rows?.length === 0 && <p>No reviews on this page.</p>}
      {rows?.map((r) => (
        <article key={r._id}>
          <p>
            {r.type} · {r.priority} · {new Date(r.createdAt).toLocaleString()}
          </p>
          <Link to={"/product/" + r.product}>Review listing</Link>
          <p>{r.evidence}</p>
          {r.related.map((id) => (
            <Link key={id} to={"/product/" + id}>
              {" "}
              Comparable {id.slice(-5)}{" "}
            </Link>
          ))}
          <p>{r.notes}</p>
          {r.status === "open" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const notes = new FormData(e.currentTarget).get("notes");
                run(async () => {
                  await api.post("/intelligence/trust/resolve", {
                    key: r._id,
                    notes,
                  });
                  await load(page);
                });
              }}
            >
              <label>
                Resolution notes
                <input required maxLength={1000} name="notes" />
              </label>
              <button disabled={busy}>Resolve review</button>
            </form>
          )}
        </article>
      ))}
      {page > 1 && (
        <button disabled={busy} onClick={() => run(() => load(page - 1))}>
          Previous
        </button>
      )}
      {rows?.length === 25 && (
        <button disabled={busy} onClick={() => run(() => load(page + 1))}>
          Next
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
export default function Intelligence() {
  const { user } = useContext(AuthContext);
  const {hash,pathname}=useLocation();
  if (pathname==="/admin/trust") return <main className="workspace-page workspace"><h1>Trust review</h1><Trust/></main>;
  if (pathname==="/seller/analytics") return <main className="workspace-page workspace"><h1>Seller analytics</h1><Analytics/></main>;
  if (hash==="#trust") return <Navigate replace to="/admin/trust"/>;
  if (hash==="#analytics") return <Navigate replace to="/seller/analytics"/>;
  const visual = hash==="#visual";
  return <main className={"shopping-shell "+(visual?"visual-workspace":"assistant-workspace")} key={user._id}>
    <PageHeading title={visual?"Visual search":"Shopping assistant"}>
      <Link className="utility-button" to={visual?"/intelligence":"/intelligence#visual"}><Icon name={visual?"spark":"camera"}/>{visual?"Shopping assistant":"Visual search"}</Link>
    </PageHeading>
    {visual ? <Visual/> : <Shopping/>}
  </main>;
}
