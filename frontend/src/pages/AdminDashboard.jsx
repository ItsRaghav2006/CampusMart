import {DataTable,PageHeading} from "../components/Workspace";
import {formatPrice} from "../formatPrice";
import {Link} from "react-router-dom";
import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api, { assetUrl } from "../api/axios";
import { toast } from "react-toastify";



function AdminDashboard() {
  const [loadFailed, setLoadFailed] = useState(false);
  const [stats, setStats] = useState(null);
  const [pendingProducts, setPendingProducts] = useState([]);
  const [recentProducts, setRecentProducts] = useState([]);

  const fetchStats = useCallback(async (signal) => {
    try {
      const res = await api.get("/admin/dashboard", { signal });
      setStats(res.data);
    } catch {
      if (!signal?.aborted) setLoadFailed(true);
    }
  }, []);

  const fetchPendingProducts = useCallback(async (signal) => {
    try {
      const res = await api.get("/products/pending", { signal });
      setPendingProducts(res.data);
    } catch {
      if (!signal?.aborted) setLoadFailed(true);
    }
  }, []);

  const handleApproval = async (id, status) => {
    try {
      await api.put(`/products/approve/${id}`, { status });
      toast.success(`Product ${status} successfully`);
      fetchPendingProducts();
      fetchStats();
    } catch {
      toast.error("Error updating product status");
    }
  };

  const fetchRecentProducts = useCallback(async (signal) => {
    try {
      const res = await api.get("/products?sort=newest&page=1", { signal });
      setRecentProducts(res.data.products.slice(0, 5));
    } catch {
      if (!signal?.aborted) setLoadFailed(true);
    }
  }, []);

  useRequestEffect(useCallback(signal => {
    void fetchStats(signal);
    void fetchPendingProducts(signal);
    void fetchRecentProducts(signal);
  }, [fetchStats, fetchPendingProducts, fetchRecentProducts]));

  if (loadFailed) return <p role="alert">Could not load the admin dashboard. Refresh to try again.</p>;
  if (!stats) return <div className="container mt-8"><div className="skeleton" style={{ height: '300px' }}></div></div>;

  return <main className="workspace-page admin-overview">
    <PageHeading title="Admin dashboard"/>
    <dl className="analytics-metrics">
      {[["Users",stats.totalUsers],["Listings",stats.totalProducts],["Pending approvals",stats.pendingProducts],["Online paid order value",formatPrice(stats.totalRevenue)]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    <section><h2>Pending approvals</h2>
      {pendingProducts.length ? <DataTable caption="Pending listings" columns={["Listing","Seller","Price","Action"]}>
        {pendingProducts.map(product=><tr key={product._id}><td><div className="data-item">{product.image && <img src={assetUrl(product.image)} alt=""/>}<Link to={"/product/"+product._id}>{product.product_name}</Link></div></td><td>{product.seller?.name||"Former member"}</td><td>{formatPrice(product.price)}</td>
          <td><div className="inline-actions"><button onClick={()=>handleApproval(product._id,"Approved")}>Approve</button><button className="utility-button" onClick={()=>handleApproval(product._id,"Rejected")}>Reject</button></div></td></tr>)}
      </DataTable> : <p>No listings awaiting review.</p>}
    </section>
    {recentProducts.length>0 && <section><h2>Latest published listings</h2><ul className="recent-list">{recentProducts.map(p=><li key={p._id}><Link to={"/product/"+p._id}>{p.product_name}</Link></li>)}</ul></section>}
  </main>;
}

export default AdminDashboard;
