"use strict";

const rateLimit = require("express-rate-limit");
const config    = require("./index");

/**
 * Applied to POST /api/reviews.
 * Limits each IP to config.rateLimit.max requests per window.
 */
const reviewLimiter = rateLimit({
  windowMs:        config.rateLimit.windowMs,
  max:             config.rateLimit.max,
  standardHeaders: true,
  legacyHeaders:   false,
  message: {
    error: `Too many review requests — please wait ${config.rateLimit.windowMs / 60_000} minutes.`,
  },
});

module.exports = { reviewLimiter };
