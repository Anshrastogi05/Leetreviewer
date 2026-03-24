"use strict";

const express  = require("express");
const mongoose = require("mongoose");

const router = express.Router();

const DB_STATES = ["disconnected", "connected", "connecting", "disconnecting"];

// GET /api/health
router.get("/", (req, res) => {
  res.json({
    status:  "ok",
    uptime:  Math.floor(process.uptime()),
    dbState: DB_STATES[mongoose.connection.readyState] ?? "unknown",
    env:     process.env.NODE_ENV ?? "development",
  });
});

module.exports = router;
