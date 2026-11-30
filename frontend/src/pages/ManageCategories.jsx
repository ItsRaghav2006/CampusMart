import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api from "../api/axios";
import { toast } from "react-toastify";

function ManageCategories() {
  const [loadFailed, setLoadFailed] = useState(false);
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState("");

  const fetchCategories = useCallback(async (signal) => {
    try {
      const res = await api.get("/categories", { signal });
      setCategories(res.data);
    } catch {
      if (!signal?.aborted) setLoadFailed(true);
    }
  }, []);

  useRequestEffect(fetchCategories);

  const handleAdd = async () => {
    if (!name.trim()) return;

    try {
      await api.post("/categories", { name });
      toast.success("Category added");
      setName("");
      fetchCategories();
    } catch (error) {
      toast.error(error.response?.data?.message || "Error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/categories/${id}`);
      toast.success("Category deleted");
      fetchCategories();
    } catch {
      toast.error("Error deleting category");
    }
  };

  if (loadFailed) return <p role="alert">Could not load this page. Refresh to try again.</p>;

  return (
    <div className="container mt-8 flex justify-center">
      <div className="glass-panel w-full max-w-md p-6">

        <h2 className="text-center mb-6">Manage Categories</h2>

        {/* Add Category */}
        <div className="flex gap-2 mb-6">
          <input
            type="text"
            placeholder="Enter category name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button className="btn" onClick={handleAdd}>
            Add
          </button>
        </div>

        {/* Category List */}
        {categories.length === 0 ? (
          <p className="text-center text-muted">No categories</p>
        ) : (
          categories.map((cat) => (
            <div
              key={cat._id}
              className="flex justify-between items-center mb-3 p-2 border rounded"
            >
              <span>
                <b>{cat.name}</b>
                <span
                  style={{
                    marginLeft: "8px",
                    fontSize: "12px",
                    color: "gray"
                  }}
                >
                  ({cat.productCount})
                </span>
              </span>
              <button
                className="btn btn-danger"
                onClick={() => handleDelete(cat._id)}
              >
                Delete
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default ManageCategories;
