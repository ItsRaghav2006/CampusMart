import ListingEditor from "../components/ListingEditor";
import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import { useParams, useNavigate } from "react-router-dom";
import api,{assetUrl} from "../api/axios";
import { toast } from "react-toastify";
import {useQuery} from "../api/useQuery";

function EditProduct() {

  const { id } = useParams();
  const navigate = useNavigate();
  const [image,setImage]=useState(null), [existing,setExisting]=useState("");
  const categories=useQuery("/categories").data||[];

  const [form, setForm] = useState({
  product_name: "",
  price: "",
  description: "",
  product_condition: "new", deliveryEnabled: false, deliveryFeeMinor: 0,
  meeting_location: "", category:""
});

  const fetchProduct = useCallback(async (signal) => {
    try {
      const res = await api.get(`/products/${id}`, { signal });

      setForm({
        product_name: res.data.product_name,
        price: res.data.price,
        description: res.data.description ?? "",
        product_condition: res.data.product_condition, deliveryEnabled: res.data.deliveryEnabled || false, deliveryFeeMinor: res.data.deliveryFeeMinor || 0,
        meeting_location: res.data.meeting_location,category:res.data.category?._id||""
      });
      setExisting(res.data.image?assetUrl(res.data.image):"");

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
      const fields={...form,...(!form.category&&{category:undefined})};
      if(image){
        const payload=new FormData();
        for(const [key,value] of Object.entries(fields))if(value!==undefined)payload.append(key,value);
        payload.append("image",image);
        await api.put(`/products/${id}`,payload);
      }else await api.put(`/products/${id}`, fields);

      toast.success("Product updated successfully");

      navigate("/");

    } catch (error) {
      toast.error(error.response?.data?.message || "Error updating product");
    }
  };

    return <ListingEditor mode="edit" form={form} setForm={setForm} categories={categories} image={image} setImage={setImage} onChange={handleChange} onSubmit={handleSubmit} existing={existing} listingId={id} onCancel={()=>navigate(-1)}/>;
}

export default EditProduct;
