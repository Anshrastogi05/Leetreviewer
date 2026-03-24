"use strict";

const mongoose = require("mongoose");
const config   = require("./index");

async function connectDB() {
  await mongoose.connect(config.mongoUri);
  console.log("✅  MongoDB connected:", config.mongoUri);
}

async function disconnectDB() {
  await mongoose.disconnect();
  console.log("🔌  MongoDB disconnected");
}

module.exports = { connectDB, disconnectDB };
