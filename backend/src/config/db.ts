import mongoose from "mongoose";
import config from "./index";
import { logInfo } from "../utils/logger";

export async function connectDB(): Promise<void> {
  await mongoose.connect(config.mongoUri);
  logInfo(`MongoDB connected: ${config.mongoUri}`);
}

export async function disconnectDB(): Promise<void> {
  await mongoose.disconnect();
  logInfo("MongoDB disconnected");
}

