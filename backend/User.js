"use strict";

const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    supabaseId: { type: String, required: true, unique: true, index: true },
    email:      { type: String, required: true, unique: true },
    name:       { type: String, default: "" },
    avatarUrl:  { type: String, default: "" },

    subscription: {
      plan: {
        type:    String,
        enum:    ["free", "pro", "premium"],
        default: "free",
      },
      stripeCustomerId:     { type: String, default: null },
      stripeSubscriptionId: { type: String, default: null },
      currentPeriodEnd:     { type: Date,   default: null },
      cancelAtPeriodEnd:    { type: Boolean, default: false },
      status: {
        type:    String,
        enum:    ["active", "trialing", "past_due", "canceled", "inactive"],
        default: "inactive",
      },
    },

    usage: {
      reviewsToday: { type: Number, default: 0 },
      lastResetDate: { type: String, default: "" }, // "YYYY-MM-DD"
      totalReviews:  { type: Number, default: 0 },
    },
  },
  { timestamps: true }
);

// ── Plan limits ───────────────────────────────────────────────
userSchema.statics.PLAN_LIMITS = {
  free:    50,
  pro:     50,
  premium: Infinity,
};

// ── Instance methods ──────────────────────────────────────────

/** Returns the daily review cap for this user's plan. */
userSchema.methods.getDailyLimit = function () {
  return userSchema.statics.PLAN_LIMITS[this.subscription.plan] ?? 50;
};

/** Resets reviewsToday to 0 if the calendar date has changed. */
userSchema.methods.resetDailyUsageIfNeeded = async function () {
  const today = new Date().toISOString().slice(0, 10);
  if (this.usage.lastResetDate !== today) {
    this.usage.reviewsToday  = 0;
    this.usage.lastResetDate = today;
    await this.save();
  }
};

/** Returns true if the user has reviews remaining today. */
userSchema.methods.canReview = function () {
  const limit = this.getDailyLimit();
  return limit === Infinity || this.usage.reviewsToday < limit;
};

module.exports = mongoose.model("User", userSchema);
