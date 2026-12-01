import Reputation from "../components/Reputation";
import { Recommendations } from "./Discovery";
import { useCallback, useState, useContext, useRef } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import { useParams, Link } from "react-router-dom";
import { AuthContext } from "../context/auth";
import api, { assetUrl } from "../api/axios";
import { toast } from "react-toastify";

function ProductDetails() {
  const { id } = useParams();
  const { user } = useContext(AuthContext);

  const [product, setProduct] = useState(null);
  const [orderedProductIds, setOrderedProductIds] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchProduct = useCallback(async (signal) => {
    try {
      const res = await api.get(`/products/${id}`, { signal });
      setProduct(res.data);
    } catch (error) {
      if (signal?.aborted) return;
      setProduct(null);
      toast.error(error.response?.data?.message || "Failed to fetch product details");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [id]);

  const fetchUserOrders = useCallback(async (signal) => {
    try {
      const res = await api.get("/orders/my-orders", { signal });

      const ids = res.data
        .filter(order =>
          order.order_status === "Placed" ||
          order.order_status === "Completed"
        )
        .map(order => order.product?._id);

      setOrderedProductIds(ids);
    } catch {
      if (!signal?.aborted) toast.error("Could not load marketplace data");
    }
  }, []);

  useRequestEffect(useCallback(signal => {
    void fetchProduct(signal);
    if (user) void fetchUserOrders(signal);
  }, [fetchProduct, fetchUserOrders, user]));

  const [delivery, setDelivery] = useState("pickup");
  const checkoutAttempt = useRef(null);
  const [busy, setBusy] = useState(false);
  const handleBuy = async () => {
    try {
      if (busy) return;
      setBusy(true);
      const terms = product._id + "/" + delivery;
      if (checkoutAttempt.current?.terms !== terms) checkoutAttempt.current = { terms, key: crypto.randomUUID() };
      await api.post(`/orders/${product._id}`, { delivery, requestKey: checkoutAttempt.current.key });
      window.location.assign("/commerce");

    } catch (error) {
      toast.error(error.response?.data?.message || "Error placing order");
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="container mt-8">
        <div className="skeleton" style={{ height: '400px', width: '100%', borderRadius: '12px' }}></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="container mt-8 text-center">
        <h2>Product not found</h2>
        <Link to="/" className="btn mt-4">Go Back Home</Link>
      </div>
    );
  }

  const alreadyOrdered = orderedProductIds.includes(product._id);

  return (
    <div className="container mt-8">
      <div className="glass-panel">
        <div className="grid grid-cols-2 gap-6" style={{ alignItems: 'start' }}>
          
          {/* Image Section */}
          <div className="glass-panel" style={{ padding: '1rem', background: 'rgba(0,0,0,0.2)' }}>
            {product.image ? (
              <img
                src={assetUrl(product.image)}
                alt={product.product_name}
                style={{ width: '100%', borderRadius: '8px', objectFit: 'cover' }}
              />
            ) : (
              <div className="flex items-center justify-center p-12 bg-slate-800 text-muted" style={{ height: '300px', borderRadius: '8px' }}>
                No Image Available
              </div>
            )}
          </div>

          {/* Details Section */}
          <div className="flex flex-col h-full">
            {product.category && (
              <span className="badge mb-4" style={{ alignSelf: 'flex-start' }}>{product.category.name}</span>
            )}
            
            <h1 style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>{product.product_name}</h1>
            <div className="card-price mb-6" style={{ fontSize: '2rem' }}>₹{product.price}</div>
            
            <div className="grid gap-4 mb-6">
              <div className="flex justify-between items-center py-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
                <span className="text-muted">Condition</span>
                <span className="font-medium">{product.product_condition}</span>
              </div>
              <div className="flex justify-between items-center py-3 border-b" style={{ borderColor: 'var(--border-color)' }}>
                <span className="text-muted">Seller</span>
                <span className="font-medium flex items-center gap-2">
                  👤 {product.seller?.name || 'Unknown'}
                </span>
              </div>
            </div>

            <div className="mb-8">
              <h3 className="mb-2">Description</h3>
              <p className="text-muted" style={{ lineHeight: '1.8' }}>
                {product.description || "No description provided."}
              </p>
            </div>

            <div className="mt-auto">
              {user?.emailVerified && <><button onClick={async () => {
                try { await api.put("/market/wishlist/" + product._id); toast.success("Saved to wishlist"); }
                catch (e) { toast.error(e.response?.data?.message || "Could not save listing"); }
              }}>Save listing</button>{user._id !== product.seller?._id && <button onClick={async () => {
                try { await api.post("/market/threads/" + product._id); window.location.assign("/commerce#messages"); }
                catch (e) { toast.error(e.response?.data?.message || "Conversation unavailable"); }
              }}>Contact seller</button>}</>}
              {product.deliveryEnabled && <label>Handover method<select value={delivery} onChange={e => setDelivery(e.target.value)}>
                <option value="pickup">Campus pickup</option><option value="delivery">Seller delivery · ₹{product.deliveryFeeMinor / 100} extra</option></select></label>}
              {user?.emailVerified && product.seller && <Reputation subject={product.seller._id} />}
              <p>Availability · {product.availability || product.approval_status}</p>
              {!user ? (
                <Link to="/login" className="btn btn-secondary w-full" style={{ padding: '1rem' }}>
                  Login to Buy
                </Link>
              ) : !user.emailVerified ? (
                <Link to="/profile" className="btn btn-secondary w-full">Verify campus email</Link>
              ) : alreadyOrdered ? (
                <button disabled className="btn w-full" style={{ background: 'rgba(255,255,255,0.1)', padding: '1rem' }}>
                  Already Ordered
                </button>
              ) : product.approval_status === "Sold" ? (
                <button disabled className="btn btn-danger w-full" style={{ padding: '1rem' }}>
                  Sold Out
                </button>
              ) : product.seller?._id === user._id ? (
                <button disabled className="btn w-full" style={{ background: 'rgba(255,255,255,0.1)', padding: '1rem' }}>
                  Your Product
                </button>
              ) : product.approval_status === "Approved" && user.role === "student" ? (
                <button disabled={busy || (product.availability && product.availability !== "available")} onClick={handleBuy} className="btn w-full" style={{ padding: '1rem', fontSize: '1.2rem' }}>
                  Buy Now
                </button>
              ) : null}
            </div>
            
          </div>
        </div>
      </div>
      <Recommendations surface="similar" product={id} />
      {user?.emailVerified && <Link to={"/intelligence?listing="+id}>Ask about this listing or find alternatives</Link>}
    </div>
  );
}

export default ProductDetails;
