import {formatPrice} from "../formatPrice";
import { useQuery } from "../api/useQuery";
import { useContext, useRef, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { toast } from "react-toastify";
import Reputation from "../components/Reputation";
import { Icon, ProductGrid, Status } from "../components/Marketplace";
import { Recommendations } from "./Discovery";
import { AuthContext } from "../context/auth";
import api, { assetUrl } from "../api/axios";

export default function ProductDetails() {
  const { id } = useParams();
  return <Listing key={id} id={id} />;
}
function Listing({ id }) {
  const { user } = useContext(AuthContext),
    navigate = useNavigate();
  const [tab,setTab] = useState("Description");
  const { data: product, error } = useQuery("/products/" + id);
  const { data: more, error: moreError } = useQuery(tab==="Seller’s listings" && product?.seller?._id ? "/products" : null);
  const { data: orders } = useQuery(user ? "/orders/my-orders" : null);
  const { data: wishlist } = useQuery(
    user?.emailVerified ? "/market/wishlist" : null,
  );
  const [override, setSaved] = useState(null),
    [delivery, setDelivery] = useState("pickup"),
    [busy, setBusy] = useState(false),
    [estimate, setEstimate] = useState(null);
  const gallery = useRef(null),
    attempt = useRef(null);
  async function run(fn) {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error(
        e.response?.data?.message || "Could not complete this action",
      );
    } finally {
      setBusy(false);
    }
  }
  if (error)
    return (
      <main className="market-wrap discovery-page">
        <Status error>
          Listing unavailable. <Link className="text-action" to="/discover">Browse marketplace</Link>
        </Status>
      </main>
    );
  if (!product)
    return (
      <main className="market-wrap discovery-page">
        <Status>Loading listing…</Status>
      </main>
    );
  const sellerListings = more?.products.filter(item=>item._id!==id && item.seller?._id===product.seller?._id).slice(0,3);
  const image = product.image && assetUrl(product.image);
  const available =
    product.approval_status === "Approved" &&
    (!product.availability || product.availability === "available");
  const owner = user?._id === product.seller?._id;
  const ordered = orders?.some(
    (o) =>
      o.product?._id === id &&
      ["Placed", "Confirmed", "Completed"].includes(o.order_status),
  );
  const saved =
    override ?? wishlist?.some((w) => (w.productId || w.product?._id) === id);
  const status =
    product.approval_status === "Approved"
      ? product.availability || "available"
      : product.approval_status;
  const price = formatPrice;
  const conversation = (offer) =>
    run(async () => {
      const { data } = await api.post("/market/threads/" + id);
      navigate(
        "/commerce?thread=" +
          data._id +
          (offer ? "&offer=1" : "") +
          "#messages",
      );
    });
  return (
    <main className="shopping-shell listing-page reference-product">
      <nav aria-label="Breadcrumb" className="product-breadcrumb"><Link to="/">Home</Link><Link to="/discover">Explore</Link>{product.category && <Link to={"/discover?category="+product.category._id}>{product.category.name}</Link>}<span>{product.product_name}</span></nav>
      <div className="detail-grid">
        <div className="detail-gallery">
          {image ? (
            <button
              className="image-zoom"
              aria-label="Enlarge listing photo"
              onClick={() => gallery.current.showModal()}
            >
              <img src={image} alt={product.product_name} />
            </button>
          ) : (
            <div className="listing-placeholder">
              <Icon name="tag" />
              No listing photo
            </div>
          )}
          {image && (
            <dialog
              ref={gallery}
              aria-label="Listing photo"
              className="image-dialog"
            >
              <form method="dialog">
                <button aria-label="Close image">Close</button>
              </form>
              <img src={image} alt={product.product_name} />
            </dialog>
          )}
        </div>
        <article className="detail-main">
          <div className="detail-tags">
            <span>{status}</span>
            <span>{product.product_condition === "new" ? "New" : "Used"}</span>
            {product.category && (
              <Link to={"/discover?category=" + product.category._id}>
                {product.category.name}
              </Link>
            )}
          </div>
          <h1>{product.product_name}</h1>
          <p className="detail-price">{price(product.price)}</p>
          <div className="product-facts"><span>{product.product_condition==="new"?"New condition":"Used condition"}</span><span><Icon name="pin"/>{product.meeting_location || "Campus pickup"}</span><span>{product.deliveryEnabled?"Pickup or delivery":"Pickup only"}</span></div>
          {product.deliveryEnabled && available && (
            <label>
              Handover method
              <select
                value={delivery}
                onChange={(e) => setDelivery(e.target.value)}
              >
                <option value="pickup">Campus pickup</option>
                <option value="delivery">Seller delivery</option>
              </select>
            </label>
          )}
          {!user && available ? (
            <Link className="btn primary-action" to="/login">
              Sign in to buy
            </Link>
          ) : user && !user.emailVerified ? (
            <Link className="btn" to="/profile">
              Verify email
            </Link>
          ) : owner ? (
            <Link className="btn secondary-action" to={"/edit-product/" + id}>
              Edit listing
            </Link>
          ) : ordered ? (
            <Link className="btn secondary-action" to="/commerce">
              View order
            </Link>
          ) : (
            available &&
            user?.role === "student" && (
              <button
                className="primary-action buy-button"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    if (attempt.current?.delivery !== delivery)
                      attempt.current = { delivery, key: crypto.randomUUID() };
                    await api.post("/orders/" + id, {
                      delivery,
                      requestKey: attempt.current.key,
                    });
                    navigate("/commerce");
                  })
                }
              >
                Buy Now
              </button>
            )
          )}
          {user?.emailVerified && (
            <div className="detail-actions">
              {!owner && available && (
                <button
                  className="secondary-action"
                  aria-pressed={!!saved}
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api[saved ? "delete" : "put"](
                        "/market/wishlist/" + id,
                      );
                      setSaved(!saved);
                      toast.success(
                        saved ? "Removed from wishlist" : "Saved to wishlist",
                      );
                    })
                  }
                >
                  <Icon name="heart" />
                  {saved ? "Saved" : "Save listing"}
                </button>
              )}
              {!owner && product.approval_status === "Approved" && (
                <>
                  <button
                    className="shopping-primary"
                    disabled={busy}
                    onClick={() => conversation(false)}
                  >
                    <Icon name="message"/> Message seller
                  </button>
                  {available && (
                    <button
                      className="shopping-yellow"
                      disabled={busy}
                      onClick={() => conversation(true)}
                    >
                      <Icon name="tag"/> Make an offer
                    </button>
                  )}
                </>
              )}
            </div>
          )}
          {user?.emailVerified && (
            <div className="detail-actions">
              <Link to={"/intelligence?listing=" + id}>
                Ask about this listing or find alternatives
              </Link>
              {available && product.category && (
                <button
                  type="button"
                  className="secondary-action"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      setEstimate(
                        (
                          await api.post("/intelligence/price", {
                            title: product.product_name,
                            category: product.category._id,
                            condition: product.product_condition,
                            exclude: id,
                          })
                        ).data,
                      );
                    })
                  }
                >
                  Compare asking prices
                </button>
              )}
            </div>
          )}
        </article>
        <aside className="product-sidebar">
          <section className="shopping-panel product-seller">
            <header className="shopping-panel-head"><span className="shopping-marker">{product.seller?.name?.[0] || "C"}</span><div><h2>{product.seller?.name || "CampusMart seller"}</h2><p>Marketplace seller</p></div></header>
            {user?.emailVerified && product.seller && <Reputation subject={product.seller._id}/>}
            <div className="pickup-panel"><Icon name="pin"/><div><h3>Pickup details</h3><p>{product.meeting_location || "Agree a public location after checkout."}</p></div></div>
            {product.deliveryEnabled && <p className="pickup-note">Seller-managed delivery · {price(product.deliveryFeeMinor / 100)} extra</p>}
          </section>
        </aside>
      </div>
      <div className="product-lower">
        <section className="shopping-panel product-info-tabs">
          <div className="shopping-tabs" aria-label="Listing information">{["Description","Details","Seller’s listings"].map(label=><button key={label} type="button" aria-pressed={tab===label} onClick={()=>setTab(label)}>{label}</button>)}</div>
          {tab==="Description" && <p className="detail-description">{product.description || "No description provided."}</p>}
          {tab==="Details" && <dl><dt>Condition</dt><dd>{product.product_condition==="new"?"New":"Used"}</dd><dt>Pickup</dt><dd>{product.meeting_location || "Arrange with the seller"}</dd><dt>Delivery</dt><dd>{product.deliveryEnabled?price(product.deliveryFeeMinor / 100)+" extra":"Pickup only"}</dd></dl>}
          {tab==="Seller’s listings" && (sellerListings?.length ? <ProductGrid items={sellerListings} compact/> : <Status error={moreError}>{moreError?"Could not load seller listings.":more?"No other listings found.":"Loading seller listings?"}</Status>)}
        </section>
        <Recommendations surface="similar" product={id}/>
      </div>
      {estimate && (
        <section className="market-section">
          <h2>Comparable asking prices</h2>
          <p>
            {estimate.range
              ? price(estimate.range.low) + " to " + price(estimate.range.high)
              : "Insufficient evidence"}{" "}
            · {estimate.sampleSize} comparable listings
          </p>
          <ProductGrid items={estimate.comparable} compact />
        </section>
      )}
    </main>
  );
}
