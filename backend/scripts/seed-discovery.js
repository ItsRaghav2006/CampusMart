// Only create a new synthetic database on the operator's loopback replica set.
const { readFileSync } = require("node:fs");
const { randomUUID } = require("node:crypto");
const mongoose = require("mongoose");
const Product = require("../models/Product");
const Category = require("../models/Category");
const User = require("../models/User");
const { Activity } = require("../models/Commerce");
async function run(){
  const [, , file, uri] = process.argv;
  if(!/^mongodb:\/\/127\.0\.0\.1:\d+\/campusmart_synthetic_[a-z0-9]+\?replicaSet=[\w-]+$/.test(uri||"")) throw Error("Supply a fresh loopback campusmart_synthetic_<suffix> replica-set URI");
  const data=JSON.parse(readFileSync(file,"utf8").replace(/^\uFEFF/,""));
  if(data.synthetic!==true || data.listings.length!==500) throw Error("Expected synthetic fixture");
  await mongoose.connect(uri,{autoIndex:false,autoCreate:false});
  if((await mongoose.connection.db.listCollections().toArray()).length) throw Error("Target database must be empty");
  await require("../services/indexes").applyIndexes();
  const categories=new Map();
  for(const name of new Set(data.listings.map(d=>d.category))) categories.set(name,(await Category.create({name})).id);
  const password=await require("../services/identity").hashPassword(randomUUID());
  const users=await User.insertMany(Array.from({length:100},(_,i)=>({name:"Synthetic student "+i,email:"fixture"+i+"@synthetic.invalid",password})));
  await Product.insertMany(data.listings.map((d,i)=>({_id:d.id,product_name:d.title,description:d.description,product_condition:d.condition,price:d.price,
    seller:users[i%100]._id,category:categories.get(d.category),meeting_location:"Synthetic campus library",approval_status:d.available?"Approved":"Sold",availability:d.available?"available":"sold"})));
  await Activity.insertMany(data.events.map(([day,user,product,kind])=>({createdAt:new Date(Date.now()-(12-day)*86400000),user:users[user]._id,product,kind})));
  console.log("Created 500 synthetic listings and 100 fictional accounts");
}
run().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
