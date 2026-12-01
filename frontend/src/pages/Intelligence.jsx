import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { AuthContext } from "../context/auth";
import api from "../api/axios";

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
  function submit(e) {
    e.preventDefault();
    run(async () => {
      const { data } = await api.post("/intelligence/assistant", {
        message,
        context: ctx,
      });
      setTurns((prev) => [...prev.slice(-15), { ...data, question: message }]);
      setCtx(data.context);
      setMessage("");
    });
  }
  return (
    <section>
      <h2>Shopping assistant</h2>
      {turns.map((t, i) => (
        <article className="glass-panel" key={i}>
          <strong>{t.question}</strong>
          <p>
            {t.message} · {t.mode}
          </p>
          {t.context?.max !== undefined && (
            <p>Per-item price limit · ₹{t.context.max}</p>
          )}
          <Cards
            items={t.items}
            selected={ctx.ids}
            select={
              i === turns.length - 1
                ? (id) =>
                    setCtx((c) => ({
                      ...c,
                      ids: c.ids.includes(id)
                        ? c.ids.filter((x) => x !== id)
                        : [...c.ids, id],
                    }))
                : null
            }
          />
        </article>
      ))}
      <form onSubmit={submit}>
        <label>
          Ask about listings
          <input
            required
            maxLength={400}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Find a calculator under ₹1,000"
          />
        </label>
        <button disabled={busy}>{busy ? "Searching…" : "Ask"}</button>
      </form>
      {turns.length > 0 && (
        <button
          disabled={busy}
          onClick={() => {
            setTurns([]);
            setCtx({ ids: [] });
          }}
        >
          Reset conversation and filters
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
function Visual() {
  const { busy, run, error } = useAction(),
    [items, setItems] = useState(null),
    [cats, setCats] = useState([]);
  return (
    <section>
      <h2>Search by image</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          for (const key of ["category", "max"])
            if (!data.get(key)) data.delete(key);
          run(async () =>
            setItems((await api.post("/intelligence/visual", data)).data.items),
          );
        }}
      >
        <input
          aria-label="Query image"
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          required
        />
        <label>
          Category
          <select
            name="category"
            onFocus={() => {
              if (!cats.length)
                run(async () => setCats((await api.get("/categories")).data));
            }}
          >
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
        <button disabled={busy}>
          {busy ? "Working…" : "Find similar images"}
        </button>
      </form>
      {items &&
        (items.length ? (
          <Cards items={items} />
        ) : (
          <p>No eligible indexed images.</p>
        ))}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
export function ListingHelp({ form, setForm, categories }) {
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
  const { busy, run, error } = useAction(),
    [data, setData] = useState(null),
    [days, setDays] = useState(30);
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
      <div style={{ overflowX: "auto" }}>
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
      <h2>My seller analytics</h2>
      <label>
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
        disabled={busy}
        onClick={() =>
          run(async () =>
            setData(
              (await api.get("/intelligence/analytics", { params: { days } }))
                .data,
            ),
          )
        }
      >
        Load analytics
      </button>
      {data && (
        <>
          <p>
            {data.active} active listings now · {data.start.slice(0, 10)}{" "}
            through {data.end.slice(0, 10)} UTC
          </p>
          {table([{ ...data, title: "All listings" }], "title")}
          <h3>Listing engagement</h3>
          {data.listings.length ? (
            table(data.listings, "title")
          ) : (
            <p>No listings.</p>
          )}
          <h3>Daily activity</h3>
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
      {error && <p role="alert">{error}</p>}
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
      <h2>Listing review queue</h2>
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
  return (
    <main className="container" key={user._id}>
      <Shopping />
      <Visual />
      {user.role === "admin" ? <Trust /> : <Analytics />}
    </main>
  );
}
