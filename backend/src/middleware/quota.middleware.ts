import type { NextFunction, Response } from "express";
import type { AuthenticatedRequest } from "../types";

export async function checkQuota(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: "Unauthorized." });
    return;
  }

  if (!user.canReview()) {
    const limit = user.getDailyLimit();
    const plan = user.subscription.plan;

    res.status(429).json({
      error: `Daily review limit reached (${limit}/day on the ${plan} plan).`,
      code: "QUOTA_EXCEEDED",
      plan,
      limit,
      used: user.usage.reviewsToday,
      upgradeTo: plan === "free" ? "pro" : "premium",
    });
    return;
  }

  next();
}

