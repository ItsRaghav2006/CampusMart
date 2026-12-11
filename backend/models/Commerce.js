const mongoose = require("mongoose");
const id = mongoose.Schema.Types.ObjectId;
function model(name, fields, indexes = []) {
  const schema = new mongoose.Schema(fields, { timestamps: true });
  for (const [keys, options] of indexes) schema.index(keys, options);
  return mongoose.model(name, schema);
}
const Location = model("PickupLocation", { campus: String, name: String, description: String, hours: String, active: { type: Boolean, default: true } });
const Code = model("HandoverCode", { _id: id, hash: String, expires: Date, attempts: Number, issued: Date });
const Notice = model("Notice", { user: id, order: id, thread: id, product: id, audience: String,
  email: { type: new mongoose.Schema({ status:String, attempts:Number, due:Date, token:String, kind:String }, { _id:false }), select:false }, event: String, read: { type: Boolean, default: false }, key: String }, [
  [{ user: 1, key: 1 }, { unique: true }], [{ user: 1, _id: -1 }, {}], [{ user:1, read:1 }, {}], [{ "email.status":1, "email.due":1 }, { sparse:true }]
]);
const PaymentEvent = model("PaymentEvent", { _id: String, order: id, payment: String, kind: String, outcome: String });
const Conversation = model("Conversation", { product: id, buyer: id, seller: id }, [[{ product: 1, buyer: 1 }, { unique: true }]]);
const Message = model("Message", { requestKey: String, thread: id, sender: id, recipient: id, text: String, read: { type: Boolean, default: false } }, [[{ thread: 1, _id: -1 }, {}]]);
const Offer = model("Offer", { requestKey: String, thread: id, product: id, buyer: id, seller: id, proposer: id, minor: Number, status: String, expires: Date, history: [{ requestKey: String, actor: id, action: String, minor: Number, at: Date }] });
const Wish = model("Wish", { user: id, product: { type: id, ref: "Product" } }, [[{ user: 1, product: 1 }, { unique: true }]]);
const Activity = model("Activity", { user: id, product: id, kind: { type: String, enum: ["view", "search", "wish", "unwish", "offer", "accept", "purchase"] } }, [[{ createdAt: 1 }, { expireAfterSeconds: 7776000 }], [{ user: 1, createdAt: -1 }, {}]]);
const Review = model("Review", { order: id, author: id, subject: id, rating: Number, text: String, reported: Boolean, hidden: Boolean }, [[{ order: 1, author: 1 }, { unique: true }]]);
module.exports = { Conversation, Message, Offer, Wish, Activity, Review, Location, Code, Notice, PaymentEvent };
