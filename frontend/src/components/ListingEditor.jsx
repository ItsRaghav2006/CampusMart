import {useRef,useState} from "react";
import {PageHeading} from "./Workspace";
import {ImagePreview} from "./Marketplace";
import PickupField from "./PickupField";
import {ListingHelp} from "../pages/Intelligence";

export default function ListingEditor({mode,form,setForm,categories,image,setImage,onChange,onSubmit,existing,listingId,onCancel}) {
  const file=useRef(null);
  const [fileError,setFileError]=useState("");
  const [busy,setBusy]=useState(false);
  const editing=mode==="edit";
  function choose(event) {
    const item=event.currentTarget.files[0];
    if (!item) return;
    if (item.size>3*1024*1024 || !["image/jpeg","image/png","image/webp"].includes(item.type)) {
      event.currentTarget.value="";
      setImage(null);
      setFileError("Choose a JPEG, PNG or WebP image up to 3 MiB.");
      return;
    }
    setFileError("");
    setImage(item);
  }
  return <main className="workspace-page listing-workspace">
    <PageHeading title={editing?"Edit listing":"Sell an item"}/>
    <form className="listing-form" onSubmit={async event=>{event.preventDefault();if (busy) return;setBusy(true);try{await onSubmit(event);}finally{setBusy(false);}}}>
      <section className="workspace-surface listing-photo"><h2>Photo</h2>
        <ImagePreview file={image} existing={existing}/>
        <div className="upload-control"><label htmlFor="image-upload">{editing?"Replace listing image":"Product image"}</label>
          <input id="image-upload" ref={file} type="file" accept="image/jpeg,image/png,image/webp" aria-describedby={fileError?"listing-photo-error":undefined} onChange={choose}/>
        </div>
        {fileError && <p id="listing-photo-error" className="field-error" role="alert">{fileError}</p>}
        {image && <button className="utility-button" type="button" onClick={()=>{setImage(null);file.current.value="";}}>{existing?"Keep original photo":"Remove selected photo"}</button>}
      </section>
      <section className="workspace-surface listing-fields"><h2>Item details</h2>
        <label>Product Name<input name="product_name" required maxLength={120} value={form.product_name} onChange={onChange}/></label>
        <div className="field-grid">
          <div><label htmlFor="listing-category">Category</label><select id="listing-category" name="category" required value={form.category} onChange={onChange}><option value="">Choose a category</option>{categories.map(c=><option key={c._id} value={c._id}>{c.name}</option>)}</select></div>
          <label>Condition<select name="product_condition" value={form.product_condition} onChange={onChange}><option value="new">New</option><option value="used">Used</option></select></label>
        </div>
        <label>Description<textarea rows={4} maxLength={3000} name="description" value={form.description} onChange={onChange} required={!editing}/></label>
        <label>Price (INR)<input name="price" type="number" min="0.01" step="0.01" required value={form.price} onChange={onChange}/></label>
        <h2>Pickup and delivery</h2><PickupField value={form.meeting_location} onChange={onChange}/>
        <label className="check-label"><input type="checkbox" checked={form.deliveryEnabled} onChange={e=>setForm({...form,deliveryEnabled:e.target.checked})}/> Offer local delivery</label>
        {form.deliveryEnabled && <label>Delivery fee (INR)<input type="number" min="0" max="1000" step="0.01" value={form.deliveryFeeMinor/100} onChange={e=>setForm({...form,deliveryFeeMinor:Math.round(Number(e.target.value)*100)})}/></label>}
        <details><summary>AI suggestions and asking prices</summary><ListingHelp form={form} setForm={setForm} categories={categories} listingId={listingId}/></details>
        <div className="inline-actions">{onCancel && <button className="utility-button" type="button" onClick={onCancel}>Cancel</button>}<button type="submit" disabled={busy}>{editing?"Save changes":"Submit Product"}</button></div>
      </section>
    </form>
  </main>;
}
