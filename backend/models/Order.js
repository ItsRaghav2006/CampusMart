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
      required: true
    },
    order_status: {
    type: String,
    enum: ["Placed", "Completed", "Cancelled"],
    default: "Placed"
    },

    payment_status: {
    type: String,
    enum: ["Pending", "Paid"],
    default: "Pending"
    }
  },
  { timestamps: true }
);

orderSchema.index({ buyer: 1, createdAt: -1 });
orderSchema.index({ product: 1 });

module.exports = mongoose.model("Order", orderSchema);
