import {DataTable, PageHeading} from "../components/Workspace";
import {formatPrice} from "../formatPrice";
import {Link} from "react-router-dom";
import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api, { assetUrl } from "../api/axios";
import { toast } from "react-toastify";

function AdminProducts() {
  const [products, setProducts] = useState(null);
  const [loadFailed,setLoadFailed]=useState(false);

  const fetchProducts = useCallback(async (signal) => {
    try {
      const res = await api.get("/products/admin/all", { signal });
      setProducts(res.data);
    } catch {
      if (signal?.aborted) return;
      setLoadFailed(true);
    }
  }, []);

  useRequestEffect(fetchProducts);

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this product?")) return;

    try {
      await api.delete(`/products/${id}`);
      toast.success("Product deleted");
      fetchProducts();
    } catch {
      toast.error("Error deleting product");
    }
  };

  const moderate = async (id,status) => {
    try {
      await api.put(`/products/approve/${id}`, { status });
      toast.success("Listing "+status.toLowerCase());
      fetchProducts();
    } catch {
      toast.error("Error approving product");
    }
  };

  const [query,setQuery] = useState("");
  const [status,setStatus] = useState("");
  const visible=products?.filter(p=>(!status||p.approval_status===status)&&p.product_name.toLowerCase().includes(query.trim().toLowerCase()));
  return <main className="workspace-page">
    <PageHeading title="Listing moderation"/>
    <div className="workspace-toolbar"><label>Search listings<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{["Pending","Approved","Rejected","Sold"].map(value=><option key={value}>{value}</option>)}</select></label>
    </div>
    {loadFailed ? <p role="alert">Could not load listings.</p> : !visible ? <p role="status">Loading listings?</p> : !visible.length ? <p role="status">No matching listings.</p> :
      <DataTable caption="Listings" columns={["Listing","Seller","Price","Status","Actions"]}>
        {visible.map(p=><tr key={p._id}><td><div className="data-item">{p.image && <img src={assetUrl(p.image)} alt=""/>}<Link to={"/product/"+p._id}>{p.product_name}</Link></div></td><td>{p.seller?.name||"Former member"}</td><td>{formatPrice(p.price)}</td><td><span className="state-pill">{p.approval_status}</span></td>
          <td><div className="inline-actions">{p.approval_status==="Pending" && <><button onClick={()=>moderate(p._id,"Approved")}>Approve</button><button className="utility-button" onClick={()=>moderate(p._id,"Rejected")}>Reject</button></>}<button className="utility-button danger-action" onClick={()=>handleDelete(p._id)}>Delete</button></div></td>
        </tr>)}
      </DataTable>}
  </main>;
}

export default AdminProducts;
