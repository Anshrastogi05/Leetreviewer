"use strict";

/**
 * Express middleware — must run AFTER requireAuth.
 * Blocks the request with 429 if the user has hit their daily review limit.
 */
async function checkQuota(req, res, next) {
  const user = req.user;
  if (!user) return res.status(401).json({ error: "Unauthorized." });

  if (!user.canReview()) {
    const limit = user.getDailyLimit();
    const plan  = user.subscription.plan;

    return res.status(429).json({
      error:     `Daily review limit reached (${limit}/day on the ${plan} plan).`,
      code:      "QUOTA_EXCEEDED",
      plan,
      limit,
      used:      user.usage.reviewsToday,
      upgradeTo: plan === "free" ? "pro" : "premium",
    });
  }

  next();
}

module.exports = { checkQuota };
