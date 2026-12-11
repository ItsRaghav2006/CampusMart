const router = require("express").Router();
const {z} = require("zod");
const protect = require("../middleware/authMiddleware");
const {validate} = require("../validation/schemas");
const Product = require("../models/Product");
const Category = require("../models/Category");
const Order = require("../models/Order");
const {available, ranked, preferences, popular} = require("../services/discovery");
const id = z.string().regex(/^[a-f0-9]{24}$/i);
const term = z.string().trim().max(100);
const fields = "product_name seller price category product_condition createdAt image deliveryEnabled";
// One insertion, deletion or substitution in a single catalogue word.
function nearWord(left, right) {
  if(Math.abs(left.length-right.length)>1) return false;
  let i=0,j=0,edits=0;
  while(i<left.length && j<right.length) {
    if(left[i]===right[j]) { i++; j++; continue; }
    if(++edits>1) return false;
    if(left.length>=right.length)i++;
    if(right.length>=left.length)j++;
  }
  return edits+left.length-i+right.length-j<=1;
}
const search = z.strictObject({ q:term.default(""), mode:z.enum(["lexical","semantic","hybrid"]).default("semantic"), category:id.optional(),
  min:z.coerce.number().nonnegative().default(0), max:z.coerce.number().nonnegative().default(1e10), condition:z.enum(["used","new"]).optional(),
  sort:z.enum(["relevance","low","high","newest"]).default("relevance"), page:z.coerce.number().int().min(1).max(1000).default(1) }).refine(q=>q.min<=q.max);

async function searchProducts(config, args) {
  const q=search.parse(args);
  const filter={...available, price:{$gte:q.min,$lte:q.max}, ...(q.category && {category:q.category}), ...(q.condition && {product_condition:q.condition})};
  const category=q.category ? await Category.findById(q.category).select("name").lean() : null;
  const ids=q.q && await ranked(config,"/search",{q:q.q,mode:q.mode,category:category?.name || "",condition:q.condition || "",min_price:q.min,max_price:q.max,limit:1000});
  let rows, source;
  if (ids?.length) {
    const docs=await Product.find({...filter,_id:{$in:ids}}).select(fields).lean();
    const map=new Map(docs.map(d=>[String(d._id),d]));
    rows=ids.map(i=>map.get(i)).filter(Boolean);
    source=q.mode;
  }
  if (!rows?.length) {
    if(q.q) {
      require("../services/telemetry").events.inc({event:"search_fallback"});
      const match={$regex:RegExp.escape(q.q),$options:"i"};
      filter.$or=[{product_name:match},{description:match}];
    }
    rows=await Product.find(filter).select(fields).sort({createdAt:-1,_id:1}).limit(1000).lean();
    source="catalogue";
  }
  if(q.sort==="low" || q.sort==="high") rows.sort((a,b)=>(a.price-b.price)*(q.sort==="low"?1:-1) || String(a._id).localeCompare(String(b._id)));
  if(q.sort==="newest") rows.sort((a,b)=>b.createdAt-a.createdAt || String(a._id).localeCompare(String(b._id)));
  return {source,total:rows.length,items:rows.slice((q.page-1)*12,q.page*12)};
}
router.get("/search",validate({query:search}),async(req,res)=>res.json(await searchProducts(req.app.locals.config,req.input.query)));
router.get("/suggest",validate({query:z.strictObject({q:term.min(1)})}),async(req,res)=>{
  const pattern={$regex:RegExp.escape(req.input.query.q),$options:"i"};
  const [rows,categories]=await Promise.all([Product.find({...available,product_name:pattern}).sort({product_name:1}).select("product_name").limit(12).lean(),Category.find({name:pattern}).select("name").limit(3).lean()]);
  if(!rows.length && req.input.query.q.length>=3){
    const sample=await Product.find(available).sort({_id:1}).select("product_name").limit(500).lean();
    const term=req.input.query.q.toLowerCase();
    rows.push(...sample.filter(p=>p.product_name.toLowerCase().split(/\W+/).some(w=>nearWord(term,w))).slice(0,12));
  }
  res.json({titles:[...new Set(rows.map(r=>r.product_name))].slice(0,6),categories});
});
router.get("/recommend",protect.optional,validate({query:z.strictObject({surface:z.enum(["personal","trending","recent","similar","category"]),product:id.optional(),category:id.optional()})}),async(req,res)=>{
  res.set("Cache-Control","private, no-store");
  const {surface,product,category}=req.input.query;
  const user=req.user?._id;
  if(surface==="recent" && !user) return res.sendStatus(401);
  if((surface==="similar" && !product)||(surface==="category" && !category)) return res.sendStatus(400);
  res.json(await recommendations(req.app.locals.config,user,{surface,product,category}));
});
async function recommendations(config,user,{surface,product,category}){
  const filter={...available,...(user && {seller:{$ne:user}}),...(surface==="category" && {category})};
  const purchased=user ? await Order.distinct("product",{buyer:user,order_status:"Completed"}) : [];
  const excluded=new Set(purchased.map(String));
  let signals={}, order=[], reason="Available on campus";
  const popularity=await popular();
  if(surface==="similar"){
    const anchor=await Product.findOne({...available,_id:product}).select("category").lean();
    if(!anchor) return {items:[]};
    signals={[product]:1};excluded.add(product);filter.category=anchor.category;reason="In the same category";
  }
  if(surface==="personal" || surface==="recent"){
    const pref=await preferences(user);
    if(surface==="recent"){order=pref.recent;reason="Recently viewed";}
    else signals=pref.signals;
  }
  if(surface!=="recent"){
    if(Object.keys(signals).length){
      const visible=await Product.distinct("_id",{approval_status:{$in:["Approved","Sold"]},_id:{ $in:Object.keys(signals) }});
      const usable=Object.fromEntries(visible.map(i=>[String(i),signals[String(i)]]));
      if(Object.keys(usable).length){
        order=await ranked(config,"/recommend",{signals:usable,popular:{}}) || [];
        if(order.length && surface==="personal") reason="Related to your recent interests";
      }
    }
    if(!order.length) order=Object.keys(popularity);
  }
  const candidates=await Product.find({...filter,_id:{$in:order.filter(i=>!excluded.has(i))}}).select(fields).lean();
  const map=new Map(candidates.map(d=>[String(d._id),d]));
  const items=order.map(i=>map.get(i)).filter(Boolean).slice(0,12);
  if(items.length<12 && surface!=="recent"){
    const fresh=await Product.find({...filter,_id:{$nin:[...excluded,...items.map(d=>d._id),...Object.keys(signals)]}}).select(fields).sort({createdAt:-1,_id:1}).limit(12-items.length).lean();
    items.push(...fresh);
  }
  return {items:items.map(d=>({...d,reason:map.has(String(d._id)) ? (reason==="Available on campus" && popularity[String(d._id)] ? "Popular on campus" : reason) : "Available on campus"}))};
}
module.exports=router;
module.exports.searchProducts=searchProducts;
module.exports.recommendations=recommendations;
