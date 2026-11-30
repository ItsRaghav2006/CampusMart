import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api, { assetUrl } from "../api/axios";
import { toast } from "react-toastify";

function AdminOrders() {
  const [orders, setOrders] = useState([]);

  const fetchOrders = useCallback(async (signal) => {
    try {
      const res = await api.get("/orders/admin/all", { signal });
      setOrders(res.data);
    } catch {
      if (signal?.aborted) return;
      toast.error("Failed to fetch orders");
    }
  }, []);

  useRequestEffect(fetchOrders);

  return (
    <div className="container mt-8">
      <h2 className="section-title mb-6">All Orders</h2>

      {orders.length === 0 ? (
        <p className="text-muted">No orders found</p>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {orders.map((order) => (
            <div key={order._id} className="card flex flex-col">

              {/* Product Image */}
              <div className="card-img-container">
                {order.product?.image ? (
                  <img
                    src={assetUrl(order.product.image)}
                    alt={order.product.product_name}
                    className="card-img"
                  />
                ) : (
                  <div className="flex items-center justify-center h-full">
                    No Image
                  </div>
                )}
              </div>

              {/* Content */}
              <div className="card-content flex flex-col flex-1">
                <h4 className="card-title">
                  {order.product?.product_name || "Deleted Product"}
                </h4>

                <div className="card-price">
                  ₹{order.price}
                </div>

                <p className="text-muted text-sm">
                  👤 Buyer: {order.buyer?.name}
                </p>

                <p className="text-muted text-sm">
                  📧 {order.buyer?.email}
                </p>

                {/* STATUS */}
                <span
                  className="badge mt-2"
                  style={{
                    background:
                      order.order_status === "Completed"
                        ? "green"
                        : order.order_status === "Cancelled"
                        ? "red"
                        : "orange",
                  }}
                >
                  {order.order_status}
                </span>

                {/* PAYMENT */}
                <span className="text-sm mt-2">
                  💳 {order.payment_status}
                </span>

                {/* DATE */}
                <span className="text-xs text-muted mt-2">
                  {new Date(order.createdAt).toLocaleString()}
                </span>

              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default AdminOrders;
