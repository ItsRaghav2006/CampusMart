import ListingEditor from "../components/ListingEditor";
import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api from "../api/axios";
import { toast } from "react-toastify";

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

    return <ListingEditor mode="create" form={form} setForm={setForm} categories={categories} image={image} setImage={setImage} onChange={handleChange} onSubmit={handleSubmit} />;
}

export default AddProduct;
