import Stripe from "stripe";
import config from "./index";

export const stripe = new Stripe(config.stripeSecretKey || "");

const PRICE_TO_PLAN: Record<string, "free" | "pro" | "premium"> = {
  [String(config.stripeProPriceId || "")]: "pro",
  [String(config.stripePremiumPriceId || "")]: "premium",
};

export function planFromPriceId(priceId?: string): "free" | "pro" | "premium" {
  if (!priceId) {
    return "free";
  }
  return PRICE_TO_PLAN[priceId] ?? "free";
}

