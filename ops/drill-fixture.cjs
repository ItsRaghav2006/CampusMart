// Pipe into the isolated API container with node - on stdin.
const mongoose = require("mongoose");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const { db } = mongoose.connection;
  assert.equal(process.env.MAIL_MODE,"disabled");
  const key = "isolated-phase6-restore-fixture";
  const imageName = "8cd62ce3-d375-44b6-8ca8-d26f5b86acc2.webp";
  if (["add-image","verify-image"].includes(process.env.DRILL_MODE)) {
    assert.ok(await db.collection("categories").findOne({name:key}));
    assert.equal(await db.collection("users").countDocuments(),0);
    const bytes = await require("sharp")({create:{width:24,height:24,channels:3,background:"#2424f5"}}).webp().toBuffer();
    if (process.env.DRILL_MODE === "add-image") await fs.writeFile("/app/uploads/"+imageName,bytes,{flag:"wx"});
    const asset = await fetch("http://localhost:5000/uploads/"+imageName);
    assert.equal(asset.status,200);
    assert.deepEqual(Buffer.from(await asset.arrayBuffer()),bytes);
    console.log("WebP served byte-for-byte from managed upload storage");
  }
  if (process.env.DRILL_MODE === "seed") {
    assert.equal(await db.collection("users").countDocuments(),0);
    await db.collection("categories").updateOne({name:key},{$setOnInsert:{name:key}},{upsert:true});
    const user = new mongoose.Types.ObjectId();
    await db.collection("notices").updateOne({key},{$setOnInsert:{key,user,event:"confirmed",email:{status:"pending",due:new Date(),attempts:0}}},{upsert:true});
    await fs.writeFile("/app/uploads/drill-fixture.txt",key,{flag:"wx"});
  } else {
    assert.ok(await db.collection("categories").findOne({name:key}));
    assert.equal((await db.collection("notices").findOne({key})).email.status,"pending");
    assert.equal(await fs.readFile("/app/uploads/drill-fixture.txt","utf8"),key);
    const result = await fetch("http://localhost:5000/api/categories");
    assert.ok(result.ok);
    assert.ok(JSON.stringify(await result.json()).includes(key));
    console.log("Restored category API, pending outbox and upload verified");
  }
}
run().finally(()=>mongoose.disconnect()).catch(error=>{console.error(error.name);process.exitCode=1;});
