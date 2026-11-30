// config/db.js
const mongoose = require("mongoose");

const connectDB = uri => mongoose.connect(uri, {
  autoIndex: false, autoCreate: false, serverSelectionTimeoutMS: 5000
});

module.exports = connectDB;
