import {PageHeading} from "../components/Workspace";
import OrderSummary from "../components/OrderSummary";
import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api from "../api/axios";
import { toast } from "react-toastify";

function UserDashboard() {
  const [loadFailed, setLoadFailed] = useState(false);
  const [orders, setOrders] = useState(null);

  const fetchOrders = useCallback(async (signal) => {
    try {
      const res = await api.get("/orders/my-orders", { signal });
      setOrders(res.data);
    } catch {
      if (!signal?.aborted) setLoadFailed(true);
    }
  }, []);

  useRequestEffect(fetchOrders);

  const handleCancel = async (orderId) => {
    if (!window.confirm("Cancel this order?")) return;
    try {
      await api.put(`/orders/cancel/${orderId}`);
      toast.info("Order cancelled");
      fetchOrders();
    } catch {
      toast.error("Cancellation failed");
    }
  };

  if (loadFailed) return <p role="alert">Could not load this page. Refresh to try again.</p>;

  return <main className="workspace-page"><PageHeading title="Purchases"/>
    <OrderSummary orders={orders}  onCancel={handleCancel}/>
  </main>;
}

export default UserDashboard;
