import { PageHeading } from "../components/Workspace";
import { useQuery } from "../api/useQuery";
import { useContext, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AuthContext } from "../context/auth";
import { Icon, ProductGrid, SearchBar, Status } from "../components/Marketplace";

export function Recommendations({
  surface,
  product,
  category,
  hideEmpty = false,
}) {
  const { data, error } = useQuery("/discovery/recommend", {
    surface,
    product,
    category,
  });
  const titles = {
    personal: "Recommended for you",
    recent: "Recently viewed",
    similar: "Similar listings",
    trending: "Trending on campus",
    category: "In this category",
  };
  if (hideEmpty && (!data?.items.length || error)) return null;
  return (
    <section className="market-section">
      <h3>{titles[surface]}</h3>
      {error ? (
        <Status error>Recommendations unavailable.</Status>
      ) : !data ? (
        <Status>Loading listings…</Status>
      ) : data.items.length ? (
        <ProductGrid items={data.items.slice(0, 6)} compact />
      ) : (
        <Status>No listings to show yet.</Status>
      )}
    </section>
  );
}
const defaults = { q: "", mode: "semantic", sort: "relevance", page: 1 };
export default function Discovery() {
  const { user } = useContext(AuthContext);
  const [params, setParams] = useSearchParams();
  const filters = {...defaults};
  for (const key of ["category","q","sort","mode","condition","min","max"]) {
    if (params.get(key)) filters[key] = params.get(key);
  }
  filters.page = Math.max(1, Number(params.get("page")) || 1);
  const [retry, setRetry] = useState(0);
  const drawer = useRef(null);
  function setFilters(next) {
    const query = new URLSearchParams();
    for (const [key,value] of Object.entries(next)) {
      if (value !== undefined && value !== "" && value !== defaults[key]) query.set(key,value);
    }
    setParams(query);
  }
  const update = patch => setFilters({...filters,page:1,...patch});
  const { data, error } = useQuery("/discovery/search", filters, 250, retry);
  const categories = useQuery("/categories").data || [];
  const active = Object.keys(filters).filter(
    (k) =>
      !["page", "q"].includes(k) &&
      filters[k] !== undefined &&
      filters[k] !== defaults[k],
  );
  const fields = (
    <>
      <fieldset className="discovery-condition-field"><legend>Condition</legend>
        {[["","Any"],["new","New"],["used","Used"]].map(([value,label])=><button key={value} className="shopping-outline" type="button" aria-pressed={(filters.condition || "")===value} onClick={()=>update({condition:value || undefined})}>{label}</button>)}
      </fieldset>
      <fieldset className="discovery-price-field"><legend>Price range</legend>
        <div>{["min","max"].map(key=><input key={key} aria-label={key==="min"?"Minimum price":"Maximum price"} min="0" type="number" value={filters[key] ?? ""} placeholder={key==="min"?"Min":"Max"} onChange={e=>update({[key]:e.target.value || undefined})}/>)}</div>
      </fieldset>
      <details><summary>Advanced search</summary>
      <label>
        Search mode
        <select
          value={filters.mode}
          onChange={(e) => update({ mode: e.target.value })}
        >
          <option value="semantic">Match by meaning</option>
          <option value="lexical">Keyword</option>
          <option value="hybrid">Meaning and keywords</option>
        </select>
      </label>
      </details>
    </>
  );
  return (
    <main className="shopping-shell reference-discovery">
      <PageHeading title="Discover"/>
      <div className="discovery-search-row"><SearchBar initial={filters.q} onChange={q=>update({q})} onSearch={(q,category)=>update(category?{q,category}:{q})} separateVisual/></div>
      <nav className="browse-tabs" aria-label="Categories">
        {[{_id:"",name:"All categories"},...categories].map(category=>{
          const query=new URLSearchParams(params);
          query.delete("page");
          if(category._id) query.set("category",category._id); else query.delete("category");
          return <Link key={category._id} to={"/discover"+(query.size?"?"+query:"")} aria-current={(filters.category || "")===category._id?"page":undefined}>{category.name}</Link>;
        })}
      </nav>
      <div className="shopping-split discovery-split">
      <aside className="shopping-panel discovery-options">
        <header className="shopping-panel-head"><Icon name="sliders"/><h2>Filters</h2></header>
        <div className="discovery-fields">{fields}</div>
      </aside>
      <section className="discovery-results" aria-label="Search results">
        <header className="shopping-panel-head"><p role="status">{data ? data.total+" "+(data.total===1?"listing":"listings")+" found" : "Finding listings…"}</p>
      <label className="shopping-sort">
        Sort
        <select
          value={filters.sort}
          onChange={(e) => update({ sort: e.target.value })}
        >
          <option value="relevance">Relevance</option>
          <option value="newest">Newest</option>
          <option value="low">Price low to high</option>
          <option value="high">Price high to low</option>
        </select>
      </label>
        </header>
      <button
        className="mobile-filters"
        onClick={() => drawer.current.showModal()}
      >
        Filters {active.length > 0 && "(" + active.length + ")"}
      </button>
      <dialog
        ref={drawer}
        className="filter-drawer"
        aria-labelledby="filter-heading"
      >
        <h2 id="filter-heading">Filters</h2>
        <div className="filter-fields">{fields}</div>
        <form method="dialog">
          <button>View results</button>
        </form>
      </dialog>
      {active.length > 0 && (
        <div className="filter-chips active-filters">
          {active.map((k) => (
            <button
              key={k}
              onClick={() => update({ [k]: defaults[k] })}
              aria-label={"Remove " + k + " filter"}
            >
              {k === "category"
                ? categories.find((c) => c._id === filters[k])?.name ||
                  "Category"
                : filters[k]}{" "}
              ×
            </button>
          ))}
          <button onClick={() => setFilters({ ...defaults, q: filters.q })}>
            Clear filters
          </button>
        </div>
      )}
      {error ? (
        <Status error>
          Could not search. Check your filters and{" "}
          <button onClick={() => setRetry((n) => n + 1)}>retry</button>.
        </Status>
      ) : !data ? (
        <Status>Searching…</Status>
      ) : (
        <>
          {data.items.length ? (
            <ProductGrid items={data.items} wishes />
          ) : (
            <Status>
              No matching listings. Try a broader search or clear your filters.
            </Status>
          )}
          {(filters.page > 1 || filters.page * 12 < data.total) && <nav className="market-pagination" aria-label="Search results pages">
            {filters.page > 1 && (
              <button onClick={() => update({ page: filters.page - 1 })}>
                Previous
              </button>
            )}
            {filters.page * 12 < data.total && (
              <button onClick={() => update({ page: filters.page + 1 })}>
                Next
              </button>
            )}
          </nav>}
        </>
      )}
      </section></div>
      {!filters.category && !filters.q && <details className="discovery-suggestions">
        <summary>Recommendations</summary>
        <Recommendations surface="trending" hideEmpty/>
        {user && <><Recommendations surface="personal" hideEmpty/><Recommendations surface="recent" hideEmpty/></>}
      </details>}
    </main>
  );
}
