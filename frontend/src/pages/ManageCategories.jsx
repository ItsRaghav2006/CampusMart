import {DataTable, PageHeading} from "../components/Workspace";
import { useCallback, useState } from "react";
import { useRequestEffect } from "../api/useRequestEffect";
import api from "../api/axios";
import { toast } from "react-toastify";

function ManageCategories() {
  const [loadFailed, setLoadFailed] = useState(false);
  const [categories, setCategories] = useState(null);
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
    if (!window.confirm("Delete this category?")) return;
    try {
      await api.delete(`/categories/${id}`);
      toast.success("Category deleted");
      fetchCategories();
    } catch {
      toast.error("Error deleting category");
    }
  };

  if (loadFailed) return <p role="alert">Could not load this page. Refresh to try again.</p>;

  return <main className="workspace-page categories-admin"><PageHeading title="Categories"/>
    <form className="workspace-toolbar" onSubmit={event=>{event.preventDefault();void handleAdd();}}>
      <label>Category name<input required maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label><button>Add category</button>
    </form>
    {categories ? categories.length ? <DataTable caption="Listing categories" columns={["Category","Listings","Actions"]}>
      {categories.map(cat=><tr key={cat._id}><th scope="row">{cat.name}</th><td>{cat.productCount??"?"}</td><td><button className="utility-button danger-action" onClick={()=>handleDelete(cat._id)}>Delete</button></td></tr>)}
    </DataTable> : <p role="status">No categories.</p> : <p role="status">Loading categories?</p>}
  </main>;
}

export default ManageCategories;
