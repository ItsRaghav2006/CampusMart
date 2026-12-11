const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    product_name: {
      type: String,
      required: true
    },
    price: {
      type: Number,
      required: true,
      min: 0.01,
      max: 10000000
    },
    lastApprovedPrice: { type:Number, select:false },
    description: {
      type: String
    },
    product_condition: {
      type: String,
      enum: ["new", "used"],
      default: "used"
    },
    meeting_location: {
      type: String,
      required: true
    },
    approval_status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected", "Sold"],
      default: "Pending"
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true
    },
    image: {
      type: String
    }
  },
  { timestamps: true }
);

productSchema.index({ approval_status: 1, category: 1, createdAt: -1 });
productSchema.index({ seller: 1 });
productSchema.add({
  allocation: { type: mongoose.Schema.Types.ObjectId, select: false },
  availability: { type: String, enum: ["available", "reserved", "allocated", "sold"], default: "available" },
  deliveryEnabled: { type: Boolean, default: false },
  deliveryFeeMinor: { type: Number, default: 0, min: 0 }
});

module.exports = mongoose.model("Product", productSchema);
