import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api, { assetUrl } from "../api/axios";
import { toast } from "react-toastify";

function AdminProducts() {
  const [products, setProducts] = useState([]);

  const fetchProducts = useCallback(async (signal) => {
    try {
      const res = await api.get("/products/admin/all", { signal });
      setProducts(res.data);
    } catch {
      if (signal?.aborted) return;
      toast.error("Failed to load products");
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

  const handleApprove = async (id) => {
    try {
      await api.put(`/products/approve/${id}`, { status: "Approved" });
      toast.success("Product approved");
      fetchProducts();
    } catch {
      toast.error("Error approving product");
    }
  };

  return (
    <div className="container mt-8">
      <h2 className="section-title mb-6">All Products</h2>

      {products.length === 0 ? (
        <p className="text-muted">No products found</p>
      ) : (
        <div className="grid grid-cols-4 gap-4">
          {products.map((product) => (
            <div key={product._id} className="card flex flex-col">

              {/* Image */}
              <div className="card-img-container">
                {product.image ? (
                  <img
                    src={assetUrl(product.image)}
                    alt={product.product_name}
                    className="card-img"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    No Image
                  </div>
                )}
              </div>

              {/* Content */}
              <div className="card-content flex flex-col flex-1">
                <h4 className="card-title">{product.product_name}</h4>

                <div className="card-price">₹{product.price}</div>

                <p className="text-muted text-sm">
                  👤 {product.seller?.name}
                </p>

                {/* STATUS */}
                <span
                  className="badge mt-2"
                  style={{
                    background:
                      product.approval_status === "Approved"
                        ? "green"
                        : product.approval_status === "Pending"
                        ? "orange"
                        : "red",
                  }}
                >
                  {product.approval_status}
                </span>

                {/* ACTIONS */}
                <div className="flex gap-2 mt-auto pt-4">
                  {product.approval_status === "Pending" && (
                    <button
                      className="btn btn-success flex-1"
                      onClick={() => handleApprove(product._id)}
                    >
                      Approve
                    </button>
                  )}

                  <button
                    className="btn btn-danger flex-1"
                    onClick={() => handleDelete(product._id)}
                  >
                    Delete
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

export default AdminProducts;
