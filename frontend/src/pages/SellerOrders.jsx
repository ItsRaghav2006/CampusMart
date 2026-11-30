import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api, { assetUrl } from "../api/axios";

function SellerOrders() {
  const [loadFailed, setLoadFailed] = useState(false);
  const [orders, setOrders] = useState([]);

  const fetchSellerOrders = useCallback(async (signal) => {
    try {
      const res = await api.get("/orders/seller-orders", { signal });
      setOrders(res.data);
    } catch {
      if (!signal?.aborted) setLoadFailed(true);
    }
  }, []);

  useRequestEffect(fetchSellerOrders);

  if (loadFailed) return <p role="alert">Could not load this page. Refresh to try again.</p>;

  return (
    <div className="container mt-8">
      <a href="/commerce">Manage schedules and handovers</a>
      <h2 className="section-title mb-6">Seller Orders</h2>

      {orders.length === 0 ? (
        <div className="glass-panel text-center py-12" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
          <div style={{ fontSize: '48px' }}>🏷️</div>
          <h3 className="section-title" style={{ marginBottom: '0' }}>No orders yet</h3>
          <p className="text-muted mt-2">No one has purchased your products yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2">
          {orders.map((order) => (
            <div key={order._id} className="glass-panel flex gap-6" style={{ padding: '1.5rem', alignItems: 'center' }}>
              
              <div style={{ width: '120px', height: '120px', borderRadius: '8px', overflow: 'hidden', background: 'rgba(0,0,0,0.2)', flexShrink: 0 }}>
                {order.product?.image ? (
                  <img
                    src={assetUrl(order.product.image)}
                    alt="product"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted text-sm">No Image</div>
                )}
              </div>

              <div className="flex-1">
                <h4 className="card-title mb-1 line-clamp-1">{order.product?.product_name || "Unknown Product"}</h4>
                <div className="text-muted" style={{ fontSize: '14px', marginBottom: '8px' }}>Order ID: {order._id}</div>
                
                <div className="card-price mb-3">₹{order.price}</div>

                <div className="grid gap-2 mb-3" style={{ fontSize: '0.9rem' }}>
                  <div className="flex justify-between">
                    <span className="text-muted">Buyer:</span>
                    <span>{order.buyer?.name}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Email:</span>
                    <span>{order.buyer?.email}</span>
                  </div>
                </div>

                <div className="flex gap-4 border-t pt-3 mt-3" style={{ fontSize: '14px', borderColor: 'var(--border-color)' }}>
                  <div>
                    <span className="text-muted small-label">Status: </span>
                    <span className={`badge ${order.order_status === 'Pending' ? 'badge-pending' : order.order_status === 'Cancelled' ? 'badge-cancelled' : 'badge-paid'}`}>
                      {order.order_status}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted small-label">Payment: </span>
                    <span className={`badge ${order.payment_status === 'Pending' ? 'badge-pending' : 'badge-paid'}`}>
                      {order.payment_status}
                    </span>
                  </div>
                </div>

              </div>

            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default SellerOrders;
