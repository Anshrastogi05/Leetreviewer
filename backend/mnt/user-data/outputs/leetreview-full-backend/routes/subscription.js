"use strict";

const express              = require("express");
const User                 = require("../models/User");
const { requireAuth }      = require("../middleware/auth");
const { stripe, planFromPriceId } = require("../services/stripe");
const config               = require("../config");

const router = express.Router();

// ── GET /api/subscription/status ─────────────────────────────
// Returns the current user's plan, billing status, and today's usage.
router.get("/status", requireAuth, (req, res) => {
  const user  = req.user;
  const limit = user.getDailyLimit();

  return res.json({
    plan:              user.subscription.plan,
    status:            user.subscription.status,
    currentPeriodEnd:  user.subscription.currentPeriodEnd,
    cancelAtPeriodEnd: user.subscription.cancelAtPeriodEnd,
    stripeCustomerId:  user.subscription.stripeCustomerId,
    usage: {
      reviewsToday: user.usage.reviewsToday,
      limit:        limit === Infinity ? null : limit,
      totalReviews: user.usage.totalReviews,
    },
  });
});

// ── POST /api/subscription/create-checkout ────────────────────
// Creates a Stripe Checkout session and returns the redirect URL.
router.post("/create-checkout", requireAuth, async (req, res, next) => {
  const { plan } = req.body;
  const priceId  = plan === "pro"
    ? config.stripeProPriceId
    : config.stripePremiumPriceId;

  if (!priceId) return res.status(400).json({ error: "Invalid plan." });

  try {
    // Create Stripe customer on first checkout
    let customerId = req.user.subscription.stripeCustomerId;
    if (!customerId) {
      const customer = await stripe.customers.create({
        email:    req.user.email,
        metadata: {
          supabaseId: req.user.supabaseId,
          mongoId:    req.user._id.toString(),
        },
      });
      customerId = customer.id;
      req.user.subscription.stripeCustomerId = customerId;
      await req.user.save();
    }

    const session = await stripe.checkout.sessions.create({
      customer:             customerId,
      mode:                 "subscription",
      payment_method_types: ["card"],
      line_items:           [{ price: priceId, quantity: 1 }],
      success_url:          `${config.frontendUrl}/dashboard?checkout=success`,
      cancel_url:           `${config.frontendUrl}/pricing?checkout=canceled`,
      metadata:             { supabaseId: req.user.supabaseId },
      subscription_data: {
        trial_period_days: 7,
        metadata:          { supabaseId: req.user.supabaseId },
      },
    });

    return res.json({ url: session.url });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/subscription/create-portal ─────────────────────
// Opens the Stripe billing portal so the user can manage / cancel.
router.post("/create-portal", requireAuth, async (req, res, next) => {
  const customerId = req.user.subscription.stripeCustomerId;
  if (!customerId)
    return res.status(400).json({ error: "No Stripe customer found." });

  try {
    const session = await stripe.billingPortal.sessions.create({
      customer:   customerId,
      return_url: `${config.frontendUrl}/dashboard`,
    });
    return res.json({ url: session.url });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/subscription/webhook ───────────────────────────
// Receives and verifies Stripe events, then syncs subscription state
// to MongoDB.  Requires raw (unparsed) body — see server.js.
router.post("/webhook", async (req, res) => {
  const sig = req.headers["stripe-signature"];
  let event;

  // Verify webhook signature
  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      sig,
      config.stripeWebhookSecret
    );
  } catch (err) {
    return res.status(400).send(`Webhook signature error: ${err.message}`);
  }

  // Helper — look up the MongoDB user from subscription metadata
  async function findUser(sub) {
    const supabaseId = sub.metadata?.supabaseId;
    const customerId = sub.customer;
    return supabaseId
      ? User.findOne({ supabaseId })
      : User.findOne({ "subscription.stripeCustomerId": customerId });
  }

  try {
    switch (event.type) {

      case "customer.subscription.created":
      case "customer.subscription.updated": {
        const sub  = event.data.object;
        const user = await findUser(sub);
        if (!user) break;

        const priceId = sub.items.data[0]?.price?.id;
        user.subscription.plan                = planFromPriceId(priceId);
        user.subscription.stripeSubscriptionId = sub.id;
        user.subscription.stripeCustomerId     = sub.customer;
        user.subscription.currentPeriodEnd     = new Date(sub.current_period_end * 1000);
        user.subscription.cancelAtPeriodEnd    = sub.cancel_at_period_end;
        user.subscription.status =
          sub.status === "trialing" ? "trialing"
          : sub.status === "active"   ? "active"
          : sub.status;

        await user.save();
        break;
      }

      case "customer.subscription.deleted": {
        const sub  = event.data.object;
        const user = await findUser(sub);
        if (!user) break;

        user.subscription.plan                = "free";
        user.subscription.status              = "canceled";
        user.subscription.stripeSubscriptionId = null;
        user.subscription.currentPeriodEnd    = null;
        user.subscription.cancelAtPeriodEnd   = false;
        await user.save();
        break;
      }

      case "invoice.payment_failed": {
        const inv  = event.data.object;
        const user = await User.findOne({
          "subscription.stripeCustomerId": inv.customer,
        });
        if (user) {
          user.subscription.status = "past_due";
          await user.save();
        }
        break;
      }

      default:
        // Ignore unhandled event types
        break;
    }

    return res.json({ received: true });
  } catch (err) {
    console.error("Webhook handler error:", err);
    return res.status(500).json({ error: "Webhook processing failed." });
  }
});

module.exports = router;
