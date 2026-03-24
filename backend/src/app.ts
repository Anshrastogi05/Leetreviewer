import cors from "cors";
import express from "express";
import morgan from "morgan";
import config from "./config";
import { errorHandler } from "./middleware/error.middleware";
import healthRouter from "./routes/health.routes";
import reviewRouter from "./routes/review.routes";
import subscriptionRouter from "./routes/subscription.routes";

const app = express();

const allowedOrigins = Array.from(
  new Set([
    ...String(config.frontendUrl || "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
  ])
);

app.use("/api/subscription/webhook", express.raw({ type: "application/json" }));

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(morgan(config.nodeEnv === "production" ? "combined" : "dev"));
app.use(express.json({ limit: "1mb" }));

app.use("/api/health", healthRouter);
app.use("/api/reviews", reviewRouter);
app.use("/api/subscription", subscriptionRouter);

app.use("/api/*", (req, res) => {
  res.status(404).json({ error: `${req.method} ${req.path} not found.` });
});

app.use(errorHandler);

export { allowedOrigins };
export default app;

