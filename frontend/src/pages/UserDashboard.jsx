import { useEffect, useState } from "react";
import api from "../api/axios";
import { toast } from "react-toastify";

function UserDashboard() {
  const [orders, setOrders] = useState([]);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      const res = await api.get("/orders/my-orders");
      setOrders(res.data);
    } catch (error) {
      console.error(error);
    }
  };

  const handlePayment = async (orderId) => {
    try {
      await api.put(`/orders/pay/${orderId}`);
      toast.success("Pickup confirmed. Order completed!");
      fetchOrders();
    } catch (error) {
      toast.error("Payment failed");
    }
  };

  const handleCancel = async (orderId) => {
    try {
      await api.put(`/orders/cancel/${orderId}`);
      toast.info("Order cancelled");
      fetchOrders();
    } catch (error) {
      toast.error("Cancellation failed");
    }
  };

  return (
    <div className="container mt-8">
      <h2 className="section-title mb-6">My Orders 🛒</h2>

      {orders.length === 0 ? (
        <div className="glass-panel text-center py-12" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
          <div style={{ fontSize: '48px' }}>🛍️</div>
          <h3 className="section-title" style={{ marginBottom: '0' }}>No orders found</h3>
          <p className="text-muted mt-2">Looks like you haven't bought anything yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2">
          {orders.map((order) => (
            <div key={order._id} className="glass-panel flex gap-6" style={{ padding: '1.5rem', alignItems: 'center' }}>
              
              <div style={{ width: '120px', height: '120px', borderRadius: '8px', overflow: 'hidden', background: 'rgba(0,0,0,0.2)', flexShrink: 0 }}>
                {order.product?.image ? (
                  <img
                    src={`http://localhost:5000/${order.product.image}`}
                    alt="product"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-muted text-sm">No Image</div>
                )}
              </div>

              <div className="flex-1 flex flex-col justify-between">
                <div>
                  <h4 className="card-title mb-1 line-clamp-1">{order.product?.product_name || "Unknown Product"}</h4>
                  <div className="text-muted" style={{ fontSize: '14px', marginBottom: '12px' }}>Order ID: {order._id}</div>
                  
                  <div className="flex gap-4 mb-2">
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
                  <div className="card-price mb-4">₹{order.price}</div>
                </div>

                <div className="flex gap-2">
                  {/* Pay Button */}
                  {order.payment_status === "Pending" && order.order_status === "Placed" && (
                    <button
                      onClick={() => handlePayment(order._id)}
                      className="btn btn-success px-4 py-2"
                    >
                      Confirm Pickup
                    </button>
                  )}

                  {/* Cancel Button */}
                  {order.order_status === "Placed" && order.payment_status === "Pending" && (
                    <button
                      onClick={() => handleCancel(order._id)}
                      className="btn btn-secondary px-4 py-2 text-sm"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>

            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default UserDashboard;