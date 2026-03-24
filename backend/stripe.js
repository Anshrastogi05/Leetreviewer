"use strict";

const Stripe = require("stripe");
const config = require("./index");

// ── Singleton Stripe client ───────────────────────────────────
const stripe = new Stripe(config.stripeSecretKey);

// ── Price ID → plan name map ──────────────────────────────────
// Populated at runtime from env vars so changing prices only requires
// updating .env, not source code.
const PRICE_TO_PLAN = {
  [config.stripeProPriceId]:     "pro",
  [config.stripePremiumPriceId]: "premium",
};

function planFromPriceId(priceId) {
  return PRICE_TO_PLAN[priceId] ?? "free";
}

module.exports = { stripe, planFromPriceId };
