import {PageHeading} from "../components/Workspace";
import OrderSummary from "../components/OrderSummary";
import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api from "../api/axios";

function SellerOrders() {
  const [loadFailed, setLoadFailed] = useState(false);
  const [orders, setOrders] = useState(null);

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

  return <main className="workspace-page"><PageHeading title="Sales"/>
    <OrderSummary orders={orders} seller />
  </main>;
}

export default SellerOrders;
