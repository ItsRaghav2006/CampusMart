import {formatPrice} from "../formatPrice";
import { useQuery } from "../api/useQuery";
import { Link } from "react-router-dom";
import { Status } from "../components/Marketplace";
import {useState} from "react";
import {toast} from "react-toastify";
import api, {assetUrl} from "../api/axios";
export default function MyListings() {
  const [revision,setRevision]=useState(0),[busy,setBusy]=useState(false);
  const [filter,setFilter] = useState("All");
  const { data, error } = useQuery("/products/mine",{},0,revision);
  async function remove(id){
    if(!window.confirm("Remove this listing?")) return;
    setBusy(true);
    try {
      await api.delete("/products/"+id);
      setRevision(current=>current+1);
      toast.success("Listing removed.");
    } catch(error){
      toast.error(error.response?.data?.message||"Could not remove listing.");
    } finally {setBusy(false);}
  }
  return (
    <main className="workspace-page my-listings">
      <div className="section-bar">
        <h1>My listings</h1>
        <Link className="btn primary-action" to="/add-product">
          Sell an item
        </Link>
      </div>
      {error ? (
        <Status error>Could not load your listings.</Status>
      ) : !data ? (
        <Status>Loading listings…</Status>
      ) : !data.length ? (
        <Status>You have no listings yet.</Status>
      ) : (
        <div className="management-list">
          <nav className="filter-chips" aria-label="Listing status">{["All","Approved","Pending","Sold","Rejected"].map(status=><button key={status} aria-pressed={filter===status} onClick={()=>setFilter(status)}>{status} ({data.filter(p=>status==="All"||p.approval_status===status).length})</button>)}</nav>
          {!data.some(p=>filter==="All"||p.approval_status===filter) && <Status>No listings in this status.</Status>}
          {data.filter(p=>filter==="All"||p.approval_status===filter).map((p) => (
            <article className="listing-management-row" key={p._id}>
              {p.image && <img className="listing-thumb" src={assetUrl(p.image)} alt=""/>}
              <Link to={"/product/" + p._id}>{p.product_name}</Link>
              <span>
                {formatPrice(p.price)} <span className="state-pill">{p.approval_status}</span>{p.availability && p.availability!=="available" && <small>{p.availability}</small>}
              </span>
              {p.approval_status !== "Sold" &&
                (!p.availability || p.availability === "available") && (
                  <div className="detail-actions"><Link to={"/edit-product/" + p._id}>Edit listing</Link><button className="secondary-action" disabled={busy} onClick={()=>remove(p._id)}>Remove listing</button></div>
                )}
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
