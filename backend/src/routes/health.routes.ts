import { Router } from "express";
import mongoose from "mongoose";

const healthRouter = Router();
const DB_STATES = ["disconnected", "connected", "connecting", "disconnecting"];

healthRouter.get("/", (_req, res) => {
  res.json({
    status: "ok",
    uptime: Math.floor(process.uptime()),
    dbState: DB_STATES[mongoose.connection.readyState] ?? "unknown",
    env: process.env.NODE_ENV ?? "development",
  });
});

export default healthRouter;

