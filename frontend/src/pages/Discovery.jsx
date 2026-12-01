import {useContext, useEffect, useState} from "react";
import {Link} from "react-router-dom";
import api from "../api/axios";
import {AuthContext} from "../context/auth";

function useResults(path, params, delay=0) {
  const key=JSON.stringify(params);
  const [state,setState]=useState(null);
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      try {
        const {data}=await api.get(path,{params:JSON.parse(key),signal:controller.signal});
        if(!controller.signal.aborted)setState({key,path,data});
      } catch {if(!controller.signal.aborted)setState({key,path,error:true});}
    },delay);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[path,key,delay]);
  return state?.key===key && state?.path===path ? state : {};
}
function List({items}) {
  if(!items.length)return <p>No matching listings.</p>;
  return <ul>{items.map(p=><li key={p._id}><Link to={"/product/"+p._id}>{p.product_name}</Link> · ₹{p.price} {p.reason && <small>· {p.reason}</small>}</li>)}</ul>;
}
export function Recommendations({surface,product,category}) {
  const state=useResults("/discovery/recommend",{surface,product,category});
  const headings={personal:"For you",trending:"Trending on campus",recent:"Recently viewed",similar:"Similar listings",category:"In this category"};
  return <section><h3>{headings[surface]}</h3>{state.error?<p>Recommendations unavailable.</p>:state.data?<List items={state.data.items}/>:<p>Loading listings…</p>}</section>;
}
function Suggestions({q,onPick}) {
  const {data}=useResults("/discovery/suggest",{q},250);
  return <div>{data?.titles.map(title=><button key={title} onClick={()=>onPick({q:title})}>{title}</button>)}
    {data?.categories.map(c=><button key={c._id} onClick={()=>onPick({category:c._id,q:""})}>{c.name}</button>)}</div>;
}
export default function Discovery(){
  const {user}=useContext(AuthContext);
  const [filters,setFilters]=useState({q:"",mode:"semantic",sort:"relevance",page:1});
  const update=patch=>setFilters(prev=>({...prev,page:1,...patch}));
  const {data,error}=useResults("/discovery/search",filters,250);
  const categories=useResults("/categories",{}).data || [];
  return <main className="container"><h1>Discover listings</h1>
    <label>Search campus listings<input maxLength={100} value={filters.q} onChange={e=>update({q:e.target.value})}/></label>
    {filters.q.trim() && <Suggestions q={filters.q} onPick={update}/>}
    <label>Category<select value={filters.category||""} onChange={e=>update({category:e.target.value||undefined})}><option value="">All</option>{categories.map(c=><option key={c._id} value={c._id}>{c.name}</option>)}</select></label>
    {[["condition",["","used","new"]],["sort",["relevance","low","high","newest"]],["mode",["semantic","lexical","hybrid"]]].map(([k,choices])=><label key={k}>{k}<select value={filters[k]||""} onChange={e=>update({[k]:e.target.value||undefined})}>{choices.map(c=><option key={c} value={c}>{c||"All"}</option>)}</select></label>)}
    {["min","max"].map(k=><label key={k}>{k} price (₹)<input type="number" min="0" value={filters[k]??""} onChange={e=>update({[k]:e.target.value||undefined})}/></label>)}
    {error?<p role="alert">Could not search. Check the price range and try again.</p>:data?<><p>{data.total} results · {data.source}</p><List items={data.items}/>
    {!data.total && <button onClick={()=>setFilters({q:"",mode:"semantic",sort:"relevance",page:1})}>Clear search and filters</button>}
    {filters.page>1 && <button onClick={()=>update({page:filters.page-1})}>Previous</button>}{filters.page*12<data.total && <button onClick={()=>update({page:filters.page+1})}>Next</button>}</>:<p>Searching…</p>}
    {filters.category && <Recommendations surface="category" category={filters.category}/>}
    <Recommendations surface="trending"/>{user && <div key={user._id}><Recommendations surface="personal"/><Recommendations surface="recent"/></div>}
  </main>;
}
