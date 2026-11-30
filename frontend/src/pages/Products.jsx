import { useCallback, useEffect, useState, useContext } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api, { assetUrl } from "../api/axios";
import { AuthContext } from "../context/auth";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";

function Products() {
  const { user } = useContext(AuthContext);
  const [products, setProducts] = useState([]);
  const [orderedProductIds, setOrderedProductIds] = useState([]);
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState("");
  const [categories, setCategories] = useState([]);
  const [debouncedKeyword, setDebouncedKeyword] = useState(keyword);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [sort, setSort] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedKeyword(keyword);
    }, 500);

    return () => clearTimeout(handler);
  }, [keyword]);

  const fetchProducts = useCallback(async (signal) => {
    try {
      const res = await api.get("/products", { signal, params: { page, keyword: debouncedKeyword, category, sort } });

      setProducts(res.data.products);
      setTotalPages(res.data.totalPages);
    } catch {
      if (signal?.aborted) return;
      toast.error("Failed to fetch products");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [debouncedKeyword, category, page, sort]);

  const fetchCategories = useCallback(async (signal) => {
    try {
      const res = await api.get("/categories", { signal });
      setCategories(res.data);
    } catch {
      if (!signal?.aborted) toast.error("Could not load marketplace data");
    }
  }, []);

  const fetchUserOrders = useCallback(async (signal) => {
    try {
      const res = await api.get("/orders/my-orders", { signal });

      const ids = res.data
        .filter(order =>
          order.order_status === "Placed" ||
          order.order_status === "Completed"
        )
        .map(order => order.product?._id);

      setOrderedProductIds(ids);
    } catch {
      if (!signal?.aborted) toast.error("Could not load marketplace data");
    }
  }, []);

  useRequestEffect(fetchCategories);

  useRequestEffect(fetchProducts);

  useRequestEffect(useCallback(signal => {
    if (user) void fetchUserOrders(signal);
  }, [fetchUserOrders, user]));

  const handleBuy = async (productId) => {
    try {
      await api.post(`/orders/${productId}`);
      toast.success("Order placed successfully!");
      fetchUserOrders();
    } catch (error) {
      toast.error(error.response?.data?.message || "Error placing order");
    }
  };

  const handleDelete = async (productId) => {
  try {
    if (!window.confirm("Are you sure you want to delete this product?")) return;
    await api.delete(`/products/${productId}`);

    toast.success("Product deleted successfully");

    fetchProducts(); // refresh product list

  } catch (error) {
    toast.error(error.response?.data?.message || "Error deleting product");
  }
};


  return (
    <div className="container">
      <div className="search-toolbar glass-panel mb-8">
        <div className="search-input-wrapper">
          <span style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', fontSize: '18px', color: 'var(--text-muted)' }}>🔍</span>
          <input
            type="text"
            placeholder="Search for textbooks, electronics, and more..."
            value={keyword}
            maxLength={100}
            onChange={(e) => { setKeyword(e.target.value); setPage(1); }}
          />
        </div>
        <select
          value={category}
          onChange={(e) => { setCategory(e.target.value); setPage(1); }}
          className="search-dropdown"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat._id} value={cat._id}>
              {cat.name}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
          className="search-dropdown"
        >
          <option value="">Sort By</option>
          <option value="low">Price: Low to High</option>
          <option value="high">Price: High to Low</option>
          <option value="newest">Newest</option>
        </select>
      </div>

      <div className="flex items-center justify-between mb-6">
        <h2 className="section-title" style={{ marginBottom: 0 }}>Featured Products</h2>
      </div>

      {loading ? (
        <div className="grid grid-cols-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map(n => (
            <div key={n} className="card skeleton" style={{ height: '350px' }}></div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-12 glass-panel" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
          <div style={{ fontSize: '48px' }}></div>
          <h3 className="section-title" style={{ marginBottom: '0' }}>No products found</h3>
          <p className="text-muted">Try adjusting your search or filters to find what you're looking for.</p>
        </div>
      ) : (
        <div className="grid grid-cols-4">
          {products.map((product) => (
            <div key={product._id} className="card flex flex-col">
              <Link to={`/product/${product._id}`} className="card-img-container">
                {product.image ? (
                  <img
                    src={assetUrl(product.image)}
                    alt={product.product_name}
                    className="card-img"
                  />
                ) : (
                  <div className="flex items-center justify-center h-full w-full bg-slate-800 text-muted">
                    No Image
                  </div>
                )}
              </Link>
              
              <div className="card-content flex flex-col flex-1">
                {product.category && (
                  <span className="badge badge-category mb-2 self-start">{product.category.name}</span>
                )}
                <h3 className="card-title line-clamp-2" style={{ flex: 1 }}>{product.product_name}</h3>
                <div className="card-price mt-auto">₹{product.price}</div>
                <p
                  className="mt-2 text-sm"
                  style={{
                    display: "inline-block",
                    background: "rgba(255,255,255,0.08)",
                    padding: "4px 10px",
                    borderRadius: "999px",
                    fontSize: "12px"
                  }}
                >
                  📍 {product.meeting_location}
                </p>

                <div className="mt-4 pt-4 border-t" style={{ borderColor: 'var(--border-color)' }}>
                  {/* Action Buttons */}
                  {user ? (
                    orderedProductIds.includes(product._id) ? (
                      <button disabled className="btn w-full" style={{ background: 'rgba(255,255,255,0.1)' }}>
                        Already Ordered
                      </button>
                    ) : product.approval_status === "Sold" ? (
                      <button disabled className="btn w-full btn-danger" style={{ opacity: 1, cursor: 'not-allowed' }}>
                        Sold Out
                      </button>
                    ) : !user.emailVerified ? (
                      <Link to="/profile" className="btn btn-secondary w-full">Verify campus email</Link>
                    ) : product.seller?._id === user._id ? (
                      <div className="flex gap-2 w-full">
                        <Link
                          to={`/edit-product/${product._id}`}
                          className="btn btn-secondary w-full"
                        >
                          Edit
                        </Link>

                        <button
                          onClick={() => handleDelete(product._id)}
                          className="btn btn-danger w-full"
                        >
                          Delete
                        </button>
                      </div>
                    ) : user.role === "admin" ? null : (
                      <button
                        onClick={() => handleBuy(product._id)}
                        className="btn w-full"
                      >
                        Buy Now
                      </button>
                    )
                  ) : (
                    <Link to="/login" className="btn btn-secondary w-full">
                      Login to Buy
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-4 mt-12 mb-8">
          <button
            className="btn btn-secondary"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            ← Previous
          </button>
          
          <span className="font-medium px-4 py-2 glass-panel rounded-full" style={{ padding: '0.5rem 1rem' }}>
            Page {page} of {totalPages}
          </span>

          <button
            className="btn btn-secondary"
            disabled={page === totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

export default Products;
