import {formatPrice} from "../formatPrice";
import { useEffect, useRef, useState, useContext } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import api, { assetUrl } from "../api/axios";
import { AuthContext } from "../context/auth";

import { useQuery } from "../api/useQuery";
const paths = {
  spark: "M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z",
  message: "M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.5-4A8.5 8.5 0 1 1 21 11.5Z",
  sliders: "M3 6h18M3 12h18M3 18h18M7 4v4M15 10v4M10 16v4",
  search: "m21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  camera: "M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  heart: "M12 21S3 15 3 8c0-4 6-5 9-1 3-4 9-3 9 1 0 7-9 13-9 13Z",
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  book: "M4 5l14-2 2 4-14 3-2-2z M5 10v8l14 3v-8l-13-3 M5 14l13 3",
  audio: "M4 15V11a8 8 0 0 1 16 0v4 M4 13h4v7H4z M16 13h4v7h-4z",
  bike: "M9 17a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M23 17a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M5 17l5-9 3 9 5-8 1 8 M8 8h5 M17 5h3",
  room: "M3 20V5 M21 20v-8H3 M3 16h18 M6 8h5v4H6z",
  tag: "M3 13 13 3h8v8L11 21z M17 7h.01",
  pin: "M19 9c0 6-7 12-7 12S5 15 5 9a7 7 0 1 1 14 0Z M12 9h.01",
  bell: "M4 17h16l-2-3V9a6 6 0 0 0-12 0v5z M10 20h4",
  menu: "M3 6h18M3 12h18M3 18h18",
  arrow: "M4 12h15m-6-6 6 6-6 6",
};
export function Icon({ name, ...props }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d={paths[name] || paths.tag} />
    </svg>
  );
}
export function Wordmark() {
  return (
    <Link className="wordmark" to="/" aria-label="CampusMart home">
      CampusMart.
    </Link>
  );
}
export function SearchBar({ initial = "", onSearch, onChange, separateVisual }) {
  const navigate = useNavigate();
  const [draft, setQuery] = useState(initial),
    [open, setOpen] = useState(false);
  const query = onChange ? initial : draft;
  const { data } = useQuery(
    open && query.trim().length >= 2 ? "/discovery/suggest" : null,
    { q: query.trim() },
    250,
  );
  function search(q, category) {
    setOpen(false);
    if (onSearch) {
      onSearch(q, category);
      return;
    }
    const params = new URLSearchParams({ q });
    if (category) params.set("category", category);
    navigate("/discover?" + params);
  }
  return (
    <form
      role="search"
      className="market-search"
      onSubmit={(e) => {
        e.preventDefault();
        search(query.trim());
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <div className="market-search-field">
        <Icon name="search" />
        <input
          aria-label="Search campus listings"
          placeholder="Find textbooks, electronics, hostel essentials…"
          value={query}
          maxLength={100}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            onChange?.(e.target.value);
            setOpen(true);
          }}
        />
        {!separateVisual && <Link
          to="/intelligence#visual"
          aria-label="Search by image"
          className="icon-button"
        >
          <Icon name="camera" />
        </Link>}
        {open && (data?.titles?.length > 0 || data?.categories?.length > 0) && (
          <div className="suggestion-menu" aria-label="Search suggestions">
            {data.titles.map((title) => (
              <button
                type="button"
                key={title}
                onClick={() => {
                  setQuery(title);
                  search(title);
                }}
              >
                {title}
              </button>
            ))}
            {data.categories.map((c) => (
              <button
                type="button"
                key={c._id}
                onClick={() => {
                  setQuery("");
                  search("", c._id);
                }}
              >
                {c.name} · Category
              </button>
            ))}
          </div>
        )}
      </div>
      {separateVisual && <Link className="shopping-outline discovery-photo-link" to="/intelligence#visual"><Icon name="camera"/>Visual search</Link>}
      <button className="btn primary-action">Search</button>
    </form>
  );
}
function categoryIcon(name) {
  return /book|stationery/i.test(name)
    ? "book"
    : /electronic|audio|headphone/i.test(name)
      ? "audio"
      : /cycle|bicycle/i.test(name)
        ? "bike"
        : /furniture|room|hostel/i.test(name)
          ? "room"
          : "tag";
}
export function CategoryTiles({ categories, params }) {
  function destination(category) {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (category) next.set("category",category);
    else next.delete("category");
    return "/discover" + (next.size ? "?" + next : "");
  }
  return (
    <nav className="category-tiles" aria-label="Shop by category">
      {categories.map((c) => (
        <Link to={destination(c._id)} aria-current={params?.get("category")===c._id?"page":undefined} key={c._id}>
          <Icon name={categoryIcon(c.name)} />
          {c.name}
        </Link>
      ))}
      <Link to={destination()} aria-current={params && !params.has("category")?"page":undefined}>
        <Icon name="grid" />
        All categories
      </Link>
    </nav>
  );
}
export function ProductGrid({ items, compact = false, wishes = false, choice }) {
  const { user } = useContext(AuthContext);
  const { data } = useQuery(
    wishes && user?.emailVerified ? "/market/wishlist" : null,
  );
  const saved = new Set(data?.map((w) => w.productId || w.product?._id));
  return (
    <div className={"product-grid" + (compact ? " compact" : "")}>
      {items.map((p) => (
        <ProductCard
          key={(user?._id || "guest") + p._id}
          product={p}
          canSave={wishes && user?.emailVerified && (p.seller?._id || p.seller)!==user._id}
          saved={saved.has(p._id)}
          choice={choice}
        />
      ))}
    </div>
  );
}
function ProductCard({ product: p, canSave, saved, choice }) {
  const [override, setSaved] = useState(null),
    [busy, setBusy] = useState(false);
  const active = override ?? saved;
  useEffect(()=>{
    const sync = event => { if (event.detail.id === p._id) setSaved(event.detail.saved); };
    window.addEventListener("campusmart:wishlist",sync);
    return ()=>window.removeEventListener("campusmart:wishlist",sync);
  },[p._id]);
  const photo = p.image ? assetUrl(p.image) : null;
  async function wish() {
    setBusy(true);
    try {
      await api[active ? "delete" : "put"]("/market/wishlist/" + p._id);
      setSaved(!active);
      window.dispatchEvent(new CustomEvent("campusmart:wishlist",{detail:{id:p._id,saved:!active}}));
      toast.success(active ? "Removed from wishlist" : "Saved to wishlist");
    } catch {
      toast.error("Could not update wishlist");
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="listing-card">
      <div className="listing-media">
        <Link to={"/product/" + p._id} aria-label={"View " + p.product_name}>
          {photo ? (
            <img
              src={photo}
              alt={p.product_name}
              loading="lazy"
              decoding="async"
            />
          ) : (
            <span className="listing-placeholder">
              <Icon name="tag" />
              No photo
            </span>
          )}
        </Link>
        {p.product_condition && (
          <span className={"condition-chip " + p.product_condition}>
            {p.product_condition === "new" ? "New" : "Used"}
          </span>
        )}
        {canSave && (
          <button
            type="button"
            className="icon-button save-listing"
            aria-label={"Save " + p.product_name}
            aria-pressed={active}
            disabled={busy}
            onClick={wish}
          >
            <Icon name="heart" />
          </button>
        )}
      </div>
      <div className="listing-text">
        <Link className="listing-title" to={"/product/" + p._id}>
          {p.product_name}
        </Link>
        <strong className="listing-price">
          {formatPrice(p.price)}
        </strong>
        <small>
          <Icon name="pin" />
          {p.deliveryEnabled ? "Pickup or local delivery" : "Campus pickup"}
        </small>
        {choice && <label className="listing-compare"><input type="checkbox" checked={choice.selected.includes(p._id)} onChange={()=>choice.onSelect(p._id)}/>Compare <span className="visually-hidden">{p.product_name}</span></label>}
        {p.reason && <small className="listing-reason">{p.reason}</small>}
      </div>
    </article>
  );
}
export function Status({ children, error = false }) {
  return (
    <p className="market-status" role={error ? "alert" : "status"}>
      {children}
    </p>
  );
}
export function Footer() {
  const {pathname}=useLocation();
  if (pathname!=="/") return <footer className="internal-footer"><Link to="/">CampusMart</Link></footer>;
  return (
    <footer className="market-footer">
      <Wordmark />
      <span>The intelligent student marketplace</span>
      <Link to="/discover">Explore listings</Link>
    </footer>
  );
}
export function ImagePreview({
  file,
  existing,
  alt = "Selected product image",
}) {
  const image = useRef(null);
  useEffect(() => {
    if (!file || !image.current) return;
    const url = URL.createObjectURL(file);
    image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return file || existing ? (
    <img
      ref={image}
      className="visual-preview"
      src={file ? undefined : existing}
      alt={alt}
    />
  ) : null;
}
