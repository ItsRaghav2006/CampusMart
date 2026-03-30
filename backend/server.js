const express = require('express');
const mongoose = require('mongoose');
require('dotenv').config();
const seedCategories = require("./utils/seedCategories");

const app = express();

const cors = require("cors");
app.use(cors());

app.use(express.json());
app.use("/uploads", express.static("uploads"));

const authRoutes = require("./routes/authRoutes");
app.use("/api/auth", authRoutes);

const orderRoutes = require("./routes/orderRoutes");
app.use("/api/orders", orderRoutes);

const adminRoutes = require("./routes/adminRoutes");
app.use("/api/admin", adminRoutes);

const categoryRoutes = require("./routes/categoryRoutes");
app.use("/api/categories", categoryRoutes);

const protect = require("./middleware/authMiddleware");
app.get("/api/profile", protect, (req, res) => {
  res.json({
    message: "Protected route accessed",
    user: req.user
  });
});

const productRoutes = require("./routes/productRoutes");
app.use("/api/products", productRoutes);

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB Connected");
    seedCategories();
  })
  .catch(err => console.log(err));

app.get('/', (req, res) => {
    res.send("CampusMart API Running 🚀");
});


const PORT = 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));