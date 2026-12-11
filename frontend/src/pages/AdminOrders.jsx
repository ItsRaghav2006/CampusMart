import {DataTable, PageHeading} from "../components/Workspace";
import {formatPrice} from "../formatPrice";
import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api, { assetUrl } from "../api/axios";

function AdminOrders() {
  const [orders, setOrders] = useState(null);
  const [loadFailed,setLoadFailed]=useState(false);

  const fetchOrders = useCallback(async (signal) => {
    try {
      const res = await api.get("/orders/admin/all", { signal });
      setOrders(res.data);
    } catch {
      if (signal?.aborted) return;
      setLoadFailed(true);
    }
  }, []);

  useRequestEffect(fetchOrders);

  const [query,setQuery]=useState("");
  const [status,setStatus]=useState("");
  const visible=orders?.filter(order=>(!status||order.order_status===status) && [order.product?.product_name,order.buyer?.name,order._id.slice(-8)].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  return <main className="workspace-page"><PageHeading title="Orders"/>
    <div className="workspace-toolbar"><label>Search orders<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label><label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{[...new Set(orders?.map(order=>order.order_status)??[])].map(value=><option key={value}>{value}</option>)}</select></label></div>
    {loadFailed ? <p role="alert">Could not load orders.</p> : !visible ? <p role="status">Loading orders?</p> : !visible.length ? <p role="status">No matching orders.</p> :
      <DataTable caption="Marketplace orders" columns={["Order","Listing","Buyer","Total","Order status","Payment","Date"]}>
        {visible.map(order=><tr key={order._id}><th scope="row">{order._id.slice(-8)}</th><td><div className="data-item">{order.product?.image && <img src={assetUrl(order.product.image)} alt=""/>}{order.product?.product_name||"Unavailable listing"}</div></td><td>{order.buyer?.name||"Former member"}</td><td>{formatPrice((order.totalMinor??order.price*100)/100)}</td><td><span className="state-pill">{order.order_status}</span></td><td>{order.payment_status==="Mutual"?"Confirmed by both parties":order.payment_status}</td><td>{new Date(order.createdAt).toLocaleDateString()}</td></tr>)}
      </DataTable>}
  </main>;
}

export default AdminOrders;
