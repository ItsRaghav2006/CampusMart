import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api, { assetUrl } from "../api/axios";
import { toast } from "react-toastify";
import { useNavigate } from "react-router-dom";


function AdminDashboard() {
  const [loadFailed, setLoadFailed] = useState(false);
  const [stats, setStats] = useState(null);
  const [pendingProducts, setPendingProducts] = useState([]);
  const [recentProducts, setRecentProducts] = useState([]);
  const navigate = useNavigate();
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

  return (
    <div className="container mt-8">
      <h2 className="section-title mb-6">Admin Dashboard</h2>

      {/* Stats Section */}
      <div className="grid grid-cols-4 mb-8">
        <div className="card text-center" style={{ padding: '20px' }}>
          <h3 className="text-muted small-label mb-2">Total Users</h3>
          <p style={{ fontSize: '32px', fontWeight: 'bold', color: 'var(--primary)' }}>{stats.totalUsers}</p>
        </div>

        <div className="card text-center" style={{ padding: '20px' }}>
          <h3 className="text-muted small-label mb-2">Total Products</h3>
          <p style={{ fontSize: '32px', fontWeight: 'bold' }}>{stats.totalProducts}</p>
        </div>

        <div className="card text-center" style={{ padding: '20px' }}>
          <h3 className="text-muted small-label mb-2">Pending Approvals</h3>
          <p style={{ fontSize: '32px', fontWeight: 'bold', color: 'var(--warning)' }}>{stats.pendingProducts}</p>
        </div>

        <div className="card text-center" style={{ padding: '20px' }}>
          <h3 className="text-muted small-label mb-2">Total Revenue</h3>
          <p style={{ fontSize: '32px', fontWeight: 'bold', color: 'var(--success)' }}>₹{stats.totalRevenue}</p>
        </div>
      </div>

      <div className="mb-10">
        <h3 className="section-title mb-4">Quick Actions</h3>

        <div className="grid grid-cols-4 gap-4">
          <button
            className="btn btn-secondary"
            onClick={() => navigate("/admin/products")}
          >
            View Products
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => navigate("/admin/orders")}
          >
            View Orders
          </button>
          <button
            className="btn btn-secondary"
             onClick={() => {
                navigate("/admin/categories");
              }}
          >
            Manage Categories
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => navigate("/admin/users")}
          >
            View Users
          </button>
        </div>
      </div>
      <br />
      <div className="mb-10">
          <h3 className="section-title mb-4">Recent Activity</h3>

            <div className="glass-panel p-4">
              {recentProducts.length === 0 ? (
                <p className="text-muted">No recent activity</p>
              ) : (
                recentProducts.map((p) => (
                  <div
                    key={p._id}
                    className="flex justify-between items-center py-2 border-b"
                    style={{ borderColor: "var(--border-color)" }}
                  >
                    <span>
                      📦 <b>{p.product_name}</b> added
                    </span>
                   
                  </div>
                ))
              )}
            </div>
        </div>
              <br />
      <div className="border-t mb-8" style={{ borderColor: 'var(--border-color)' }}></div>

      {/* Pending Products Section */}
      <h3 className="section-title mb-4">Pending Approvals <span className="text-muted text-lg">({pendingProducts.length})</span></h3>

      {pendingProducts.length === 0 ? (
        <div className="glass-panel text-center py-12" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
          <div style={{ fontSize: '48px' }}>✅</div>
          <h3 className="section-title" style={{ marginBottom: '0' }}>All Caught Up</h3>
          <p className="text-muted mt-2">There are no pending products to review right now.</p>
        </div>
      ) : (
        <div className="grid grid-cols-3">
          {pendingProducts.map((product) => (
            <div key={product._id} className="card flex flex-col">
              <div className="card-img-container">
                {product.image ? (
                  <img
                    src={assetUrl(product.image)}
                    alt={product.product_name}
                    className="card-img"
                  />
                ) : (
                  <div className="w-full h-full bg-slate-800 flex items-center justify-center">No Image</div>
                )}
              </div>
              
              <div className="card-content flex-1 flex flex-col">
                <h4 className="card-title line-clamp-1">{product.product_name}</h4>
                <div className="card-price mb-2">₹{product.price}</div>
                <p className="text-muted mb-4" style={{ fontSize: '0.9rem' }}>
                  Seller: 👤 {product.seller?.name || 'Unknown'}
                </p>

                <div className="flex gap-2 mt-auto pt-4 border-t" style={{ borderColor: 'var(--border-color)' }}>
                  <button
                    onClick={() => handleApproval(product._id, "Approved")}
                    className="btn btn-success flex-1"
                  >
                    Approve
                  </button>

                  <button
                    onClick={() => handleApproval(product._id, "Rejected")}
                    className="btn btn-danger flex-1"
                  >
                    Reject
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default AdminDashboard;
