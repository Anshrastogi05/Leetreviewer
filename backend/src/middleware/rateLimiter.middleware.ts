import rateLimit from "express-rate-limit";
import config from "../config";

export const reviewLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: `Too many review requests, please wait ${
      config.rateLimit.windowMs / 60_000
    } minutes.`,
  },
});

