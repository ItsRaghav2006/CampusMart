import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api/axios";
import { toast } from "react-toastify";

function EditProduct() {

  const { id } = useParams();
  const navigate = useNavigate();

  const [form, setForm] = useState({
  product_name: "",
  price: "",
  description: "",
  product_condition: "new", deliveryEnabled: false, deliveryFeeMinor: 0,
  meeting_location: ""
});

  const fetchProduct = useCallback(async (signal) => {
    try {
      const res = await api.get(`/products/${id}`, { signal });

      setForm({
        product_name: res.data.product_name,
        price: res.data.price,
        description: res.data.description ?? "",
        product_condition: res.data.product_condition, deliveryEnabled: res.data.deliveryEnabled || false, deliveryFeeMinor: res.data.deliveryFeeMinor || 0,
        meeting_location: res.data.meeting_location
      });

    } catch {
      if (signal?.aborted) return;
      toast.error("Failed to load product");
    }
  }, [id]);

  useRequestEffect(fetchProduct);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      await api.put(`/products/${id}`, form);

      toast.success("Product updated successfully");

      navigate("/");

    } catch (error) {
      toast.error(error.response?.data?.message || "Error updating product");
    }
  };

 return (

  <div className="container mt-10 flex justify-center">
    <div className="glass-panel w-full max-w-md p-6">

  <h2 className="text-center mb-6 text-2xl font-semibold">
    Edit Product
  </h2>

  <form onSubmit={handleSubmit} className="space-y-4">
          <label><input type="checkbox" checked={form.deliveryEnabled} onChange={e => setForm({ ...form, deliveryEnabled: e.target.checked })} /> Offer local delivery</label>
          {form.deliveryEnabled && <label>Delivery fee (₹)<input type="number" min="0" max="1000" step="0.01" value={form.deliveryFeeMinor / 100}
            onChange={e => setForm({ ...form, deliveryFeeMinor: Math.round(Number(e.target.value) * 100) })} /></label>}

    <div className="form-group">
      <label>Product Name</label>
      <input
        name="product_name"
        value={form.product_name}
        onChange={handleChange}
        placeholder="Product Name"
        className="w-full"
      />
    </div>

    <div className="form-group">
      <label>Price (₹)</label>
      <input
        name="price"
        type="number"
        min="0.01"
        step="0.01"
        value={form.price}
        onChange={handleChange}
        placeholder="Price"
        className="w-full"
      />
    </div>

    <div className="form-group">
      <label>Description</label>
      <textarea
        name="description"
        value={form.description}
        onChange={handleChange}
        placeholder="Description"
        rows="4"
        className="w-full"
      />
    </div>

    <div className="form-group">
      <label>Condition</label>
      <select
        name="product_condition"
        value={form.product_condition}
        onChange={handleChange}
        className="w-full"
      >
        <option value="new">New</option>
        <option value="used">Used</option>
      </select>
    </div>
    <div className="form-group">
      <label>Meeting Location</label>

      <select
        name="meeting_location"
        value={form.meeting_location}
        onChange={handleChange}
      >
        <option value="Library Entrance">Library Entrance</option>
        <option value="Main Canteen">Main Canteen</option>
        <option value="Fruit Canteen">Fruit Canteen</option>
        <option value="Boat Club">Boat Club</option>
        <option value="Kiosk Cafe">Kiosk Cafe</option>
      </select>
    </div>

    <div className="flex gap-3 mt-6">

    <button
      type="button"
      onClick={() => navigate(-1)}
      className="btn btn-secondary flex-1"
      style={{ padding: "0.7rem" }}
    >
      Cancel
    </button>

    <button
      type="submit"
      className="btn btn-success flex-1"
      style={{ padding: "0.7rem" }}
    >
      Update Product
    </button>

  </div>

  </form>
</div>

  </div>
);

}

export default EditProduct;


