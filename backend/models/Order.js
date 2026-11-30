const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
  {
    buyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true
    },
    price: {
      type: Number,
      immutable: true,
      required: true
    },
    order_status: {
    type: String,
    enum: ["Placed", "Confirmed", "Completed", "Cancelled", "Expired"],
    default: "Placed"
    },

    payment_status: {
    type: String,
    enum: ["Pending", "BuyerReported", "SellerConfirmed", "Mutual", "Paid", "RefundRequired", "Refunded", "Failed"],
    default: "Pending"
    }
  },
  { timestamps: true }
);

orderSchema.index({ buyer: 1, createdAt: -1 });
orderSchema.add({
  seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", immutable: true },
  reservation: { type: String, enum: ["held", "allocated", "released", "fulfilled"] },
  expiresAt: Date,
  deadline: Date,
  method: { type: String, enum: ["cash", "upi", "razorpay"] },
  delivery: String,
  totalMinor: { type: Number, immutable: true },
  feeMinor: { type: Number, immutable: true },
  requestKey: String,
  offer: { type: mongoose.Schema.Types.ObjectId, immutable: true },
  capturedMinor: Number,
  capturedCurrency: String,
  refunds: [{ _id: false, providerId: String, minor: Number }],
  cancellationReason: String,
  fulfillment: { type: String, enum: ["unscheduled", "proposed", "scheduled", "ready", "handed_over", "missed"] },
  schedule: { location: mongoose.Schema.Types.ObjectId, name: String, time: Date, proposer: mongoose.Schema.Types.ObjectId },
  dispute: { status: String, reason: String, description: String, resolution: String },
  providerOrder: String,
  paymentId: String,
  history: [{ event: String, actor: mongoose.Schema.Types.ObjectId, at: Date, reason: String, notes: String }]
});
orderSchema.index({ product: 1, buyer: 1, requestKey: 1 }, { unique: true, partialFilterExpression: { requestKey: { $type: "string" } } });
orderSchema.index({ reservation: 1, expiresAt: 1 });
orderSchema.index({ product: 1 });

module.exports = mongoose.model("Order", orderSchema);
