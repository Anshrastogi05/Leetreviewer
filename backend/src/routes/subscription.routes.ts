import { Router, type NextFunction, type Response } from "express";
import type Stripe from "stripe";
import config from "../config";
import { planFromPriceId, stripe } from "../config/stripe";
import { requireAuth } from "../middleware/auth.middleware";
import User from "../models/user.model";
import type { AuthenticatedRequest } from "../types";

const subscriptionRouter = Router();

subscriptionRouter.get(
  "/status",
  requireAuth,
  (req: AuthenticatedRequest, res: Response) => {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: "Unauthorized." });
      return;
    }

    const limit = user.getDailyLimit();
    res.json({
      plan: user.subscription.plan,
      status: user.subscription.status,
      currentPeriodEnd: user.subscription.currentPeriodEnd,
      cancelAtPeriodEnd: user.subscription.cancelAtPeriodEnd,
      stripeCustomerId: user.subscription.stripeCustomerId,
      usage: {
        reviewsToday: user.usage.reviewsToday,
        limit: limit === Infinity ? null : limit,
        totalReviews: user.usage.totalReviews,
      },
    });
  }
);

subscriptionRouter.post(
  "/create-checkout",
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const user = req.user;
    if (!user) {
      res.status(401).json({ error: "Unauthorized." });
      return;
    }

    const { plan } = req.body as { plan?: "pro" | "premium" };
    const priceId =
      plan === "pro" ? config.stripeProPriceId : config.stripePremiumPriceId;

    if (!priceId) {
      res.status(400).json({ error: "Invalid plan." });
      return;
    }

    try {
      let customerId = user.subscription.stripeCustomerId;
      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          metadata: {
            supabaseId: user.supabaseId,
            mongoId: String(user._id),
          },
        });
        customerId = customer.id;
        user.subscription.stripeCustomerId = customerId;
        await user.save();
      }

      const session = await stripe.checkout.sessions.create({
        customer: customerId,
        mode: "subscription",
        payment_method_types: ["card"],
        line_items: [{ price: priceId, quantity: 1 }],
        success_url: `${config.frontendUrl}/dashboard?checkout=success`,
        cancel_url: `${config.frontendUrl}/pricing?checkout=canceled`,
        metadata: { supabaseId: user.supabaseId },
        subscription_data: {
          trial_period_days: 7,
          metadata: { supabaseId: user.supabaseId },
        },
      });

      res.json({ url: session.url });
    } catch (error) {
      next(error);
    }
  }
);

subscriptionRouter.post(
  "/create-portal",
  requireAuth,
  async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    const customerId = req.user?.subscription.stripeCustomerId;
    if (!customerId) {
      res.status(400).json({ error: "No Stripe customer found." });
      return;
    }

    try {
      const session = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: `${config.frontendUrl}/dashboard`,
      });
      res.json({ url: session.url });
    } catch (error) {
      next(error);
    }
  }
);

subscriptionRouter.post(
  "/webhook",
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    const signature = req.headers["stripe-signature"];
    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        signature as string,
        config.stripeWebhookSecret || ""
      );
    } catch (error) {
      const err = error as Error;
      res.status(400).send(`Webhook signature error: ${err.message}`);
      return;
    }

    async function findUserBySubscription(subscription: Stripe.Subscription) {
      const supabaseId = subscription.metadata?.supabaseId;
      const customerId = subscription.customer;
      return supabaseId
        ? User.findOne({ supabaseId })
        : User.findOne({ "subscription.stripeCustomerId": customerId });
    }

    try {
      switch (event.type) {
        case "customer.subscription.created":
        case "customer.subscription.updated": {
          const sub = event.data.object as Stripe.Subscription;
          const user = await findUserBySubscription(sub);
          if (!user) {
            break;
          }

          const priceId = sub.items.data[0]?.price?.id;
          user.subscription.plan = planFromPriceId(priceId);
          user.subscription.stripeSubscriptionId = sub.id;
          user.subscription.stripeCustomerId = String(sub.customer);
          user.subscription.currentPeriodEnd = new Date(
            sub.current_period_end * 1000
          );
          user.subscription.cancelAtPeriodEnd = sub.cancel_at_period_end;
          user.subscription.status =
            sub.status === "trialing"
              ? "trialing"
              : sub.status === "active"
              ? "active"
              : sub.status === "past_due"
              ? "past_due"
              : sub.status === "canceled"
              ? "canceled"
              : "inactive";

          await user.save();
          break;
        }
        case "customer.subscription.deleted": {
          const sub = event.data.object as Stripe.Subscription;
          const user = await findUserBySubscription(sub);
          if (!user) {
            break;
          }

          user.subscription.plan = "free";
          user.subscription.status = "canceled";
          user.subscription.stripeSubscriptionId = null;
          user.subscription.currentPeriodEnd = null;
          user.subscription.cancelAtPeriodEnd = false;
          await user.save();
          break;
        }
        case "invoice.payment_failed": {
          const invoice = event.data.object as Stripe.Invoice;
          const user = await User.findOne({
            "subscription.stripeCustomerId": invoice.customer,
          });
          if (user) {
            user.subscription.status = "past_due";
            await user.save();
          }
          break;
        }
        default:
          break;
      }

      res.json({ received: true });
    } catch (error) {
      console.error("Webhook handler error:", error);
      res.status(500).json({ error: "Webhook processing failed." });
    }
  }
);

export default subscriptionRouter;

