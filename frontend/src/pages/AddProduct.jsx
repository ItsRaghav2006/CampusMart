import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api from "../api/axios";
import { toast } from "react-toastify";
import { ListingHelp } from "./Intelligence";

function AddProduct() {
  const [loadFailed, setLoadFailed] = useState(false);
  const [form, setForm] = useState({
    product_name: "",
    price: "",
    description: "",
    product_condition: "new", deliveryEnabled: false, deliveryFeeMinor: 0,
    category: "",
    meeting_location: ""
  });

  const [image, setImage] = useState(null);
  const [categories, setCategories] = useState([]);

  const fetchCategories = useCallback(async (signal) => {
    try {
      const res = await api.get("/categories", { signal });
      setCategories(res.data);
    } catch {
      if (!signal?.aborted) setLoadFailed(true);
    }
  }, []);

  useRequestEffect(fetchCategories);

  const handleChange = (e) => {
  const { name, value } = e.target;

  setForm({
    ...form,
    [name]: name === "price" ? Number(value) : value
  });
};

  const handleImageChange = (e) => {
    setImage(e.target.files[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const formData = new FormData();
    formData.append("deliveryEnabled", form.deliveryEnabled);
    formData.append("deliveryFeeMinor", form.deliveryEnabled ? form.deliveryFeeMinor : 0);
    formData.append("product_name", form.product_name);
    formData.append("price", form.price);
    formData.append("description", form.description);
    formData.append("product_condition", form.product_condition);
    formData.append("category", form.category);
    if (image) formData.append("image", image);
    formData.append("meeting_location", form.meeting_location);

    try {
      await api.post("/products/add", formData, {
        headers: {
          "Content-Type": "multipart/form-data"
        }
      });

      toast.success("Product submitted for approval!");
      setForm({
        product_name: "",
        price: "",
        description: "",
        product_condition: "new", deliveryEnabled: false, deliveryFeeMinor: 0,
        category: "",
        meeting_location: ""
      });
      setImage(null);
      // Reset file input manually if needed
      document.getElementById('image-upload').value = '';
    } catch (error) {
      toast.error(error.response?.data?.message || "Error adding product");
    }
  };

  if (loadFailed) return <p role="alert">Could not load this page. Refresh to try again.</p>;

  return (
    <div className="container mt-8 flex justify-center">
      <div className="glass-panel" style={{ width: '100%', maxWidth: '600px' }}>
        <h2 className="text-center mb-6">List a New Product</h2>

        <form onSubmit={handleSubmit}>
          <ListingHelp form={form} setForm={setForm} categories={categories}/>
          <label><input type="checkbox" checked={form.deliveryEnabled} onChange={e => setForm({ ...form, deliveryEnabled: e.target.checked })} /> Offer local delivery</label>
          {form.deliveryEnabled && <label>Delivery fee (₹)<input type="number" min="0" max="1000" step="0.01" value={form.deliveryFeeMinor / 100}
            onChange={e => setForm({ ...form, deliveryFeeMinor: Math.round(Number(e.target.value) * 100) })} /></label>}
          <div className="form-group">
            <label>Product Name</label>
            <input
              name="product_name"
              placeholder="E.g., Engineering Mathematics Textbook"
              value={form.product_name}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label>Price (₹)</label>
            <input
              name="price"
              type="number"
            min="0.01"
            step="0.01"
              placeholder="Amount in INR"
              value={form.price}
              onChange={handleChange}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label>Condition</label>
              <select
                name="product_condition"
                value={form.product_condition}
                onChange={handleChange}
              >
                <option value="new">New</option>
                <option value="used">Used</option>
              </select>
            </div>

            <div className="form-group">
              <label>Category</label>
              <select
                name="category"
                value={form.category}
                onChange={handleChange}
                required
              >
                <option value="">Select Category</option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Description</label>
            <textarea
              name="description"
              placeholder="Describe the condition, features, etc."
              value={form.description}
              onChange={handleChange}
              rows="4"
              required
            />
          </div>

          <div className="form-group mb-6">
            <label>Product Image</label>
            <input
              id="image-upload"
              type="file"
            accept="image/jpeg,image/png,image/webp"
              onChange={handleImageChange}
              style={{ background: 'transparent', padding: '0.5rem 0' }}
            />
          </div>
          <div className="form-group">
            <label>Meeting Location</label>

            <select
              name="meeting_location"
              value={form.meeting_location}
              onChange={handleChange}
              required
            >
              <option value="">Select Location</option>
              <option value="Library Entrance">Library Entrance</option>
              <option value="Main Canteen">Main Canteen</option>
              <option value="Fruit Canteen">Fruit Canteen</option>
              <option value="Boat Club">Boat Club</option>
              <option value="Kiosk Cafe">Kiosk Cafe</option>
            </select>
          </div>

          <button type="submit" className="w-full btn" style={{ padding: '0.8rem' }}>
            Submit Product
          </button>
        </form>
      </div>
    </div>
  );
}

export default AddProduct;
