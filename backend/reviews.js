"use strict";

const express           = require("express");
const Review            = require("./Review");
const { getCodeReview } = require("./openai");
const { requireAuth }   = require("./auth");
const { checkQuota }    = require("./subscription");
const { reviewLimiter } = require("./rateLimiter");

const router = express.Router();

// ── POST /api/reviews ─────────────────────────────────────────
// Submit code → GPT-4o review → persist → return result
router.post("/", reviewLimiter, requireAuth, checkQuota, async (req, res, next) => {
  try {
    const { problemName, problemDifficulty, language, code, problemDescription } = req.body;

    // Validation
    if (!problemName || !problemDifficulty || !language || !code)
      return res.status(400).json({ error: "Missing required fields: problemName, problemDifficulty, language, code." });
    if (code.length > 10_000)
      return res.status(400).json({ error: "Code too long. Maximum 10 000 characters." });

    // Call GPT-4o
    const { review, tokensUsed } = await getCodeReview({
      problemName,
      problemDifficulty,
      language,
      code,
      problemDescription: problemDescription ?? "",
    });

    // Persist
    const savedReview = await Review.create({
      userId:         req.user._id,
      supabaseUserId: req.user.supabaseId,
      problemName,
      problemDifficulty,
      language,
      code,
      review,
      tokensUsed,
    });

    // Increment usage counters
    req.user.usage.reviewsToday += 1;
    req.user.usage.totalReviews += 1;
    await req.user.save();

    return res.status(201).json({
      id: savedReview._id,
      review,
      tokensUsed,
      usage: {
        reviewsToday: req.user.usage.reviewsToday,
        limit:        req.user.getDailyLimit() === Infinity ? null : req.user.getDailyLimit(),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/reviews/history ──────────────────────────────────
// Paginated history for the authenticated user (lightweight fields)
router.get("/history", requireAuth, async (req, res, next) => {
  try {
    const page  = Math.max(1, parseInt(req.query.page,  10) || 1);
    const limit = Math.min(50, parseInt(req.query.limit, 10) || 10);
    const skip  = (page - 1) * limit;

    const [reviews, total] = await Promise.all([
      Review.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select("problemName problemDifficulty language review.overallScore review.timeComplexity createdAt")
        .lean(),
      Review.countDocuments({ userId: req.user._id }),
    ]);

    return res.json({
      reviews,
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/reviews/:id ──────────────────────────────────────
// Full review — scoped to the requesting user
router.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const review = await Review.findOne({
      _id:    req.params.id,
      userId: req.user._id,
    }).lean();

    if (!review) return res.status(404).json({ error: "Review not found." });
    return res.json(review);
  } catch (err) {
    if (err.name === "CastError")
      return res.status(400).json({ error: "Invalid review ID." });
    next(err);
  }
});

// ── DELETE /api/reviews/:id ───────────────────────────────────
router.delete("/:id", requireAuth, async (req, res, next) => {
  try {
    const deleted = await Review.findOneAndDelete({
      _id:    req.params.id,
      userId: req.user._id,
    });

    if (!deleted) return res.status(404).json({ error: "Review not found." });
    return res.json({ message: "Review deleted." });
  } catch (err) {
    if (err.name === "CastError")
      return res.status(400).json({ error: "Invalid review ID." });
    next(err);
  }
});

module.exports = router;
