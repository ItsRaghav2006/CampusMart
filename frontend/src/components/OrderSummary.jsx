import {Link} from "react-router-dom";
import {DataTable} from "./Workspace";
import {assetUrl} from "../api/axios";
import {formatPrice} from "../formatPrice";

export default function OrderSummary({orders,seller,onCancel}) {
  if (!orders) return <p role="status">Loading orders?</p>;
  if (!orders.length) return <p role="status">{seller?"No sales yet.":"No purchases yet."}</p>;
  return <DataTable caption={seller?"Sales":"Purchases"} columns={["Listing","Order","Total","Status","Payment","Actions"]}>
    {orders.map(order=><tr key={order._id}><td><div className="data-item">{order.product?.image && <img src={assetUrl(order.product.image)} alt=""/>}<div><strong>{order.product?.product_name||"Unavailable listing"}</strong>{seller && order.buyer?.name && <small>{order.buyer.name}</small>}</div></div></td>
      <td>{order._id.slice(-8)}<small>{new Date(order.createdAt).toLocaleDateString()}</small></td><td>{formatPrice((order.totalMinor??order.price*100)/100)}</td>
      <td><span className="state-pill">{order.order_status}</span></td><td>{order.payment_status==="Mutual"?"Confirmed by both parties":order.payment_status}</td>
      <td><div className="inline-actions"><Link className="utility-button" to={"/commerce?order="+order._id}>View order</Link>{onCancel && order.order_status==="Placed" && order.payment_status==="Pending" && <button className="utility-button danger-action" onClick={()=>onCancel(order._id)}>Cancel</button>}</div></td></tr>)}
  </DataTable>;
}
