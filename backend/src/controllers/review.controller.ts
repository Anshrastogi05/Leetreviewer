import type { NextFunction, Response } from "express";
import mongoose from "mongoose";
import Review from "../models/review.model";
import { createReviewForUser } from "../services/review.service";
import type { AuthenticatedRequest, ReviewRequestBody } from "../types";

export async function submitReview(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const {
      problemName,
      problemDifficulty,
      language,
      code,
      problemDescription,
    } = req.body as ReviewRequestBody;

    if (!problemName || !problemDifficulty || !language || !code) {
      res.status(400).json({
        error:
          "Missing required fields: problemName, problemDifficulty, language, code.",
      });
      return;
    }

    if (code.length > 10_000) {
      res.status(400).json({
        error: "Code too long. Maximum 10,000 characters.",
      });
      return;
    }

    if (!req.user) {
      res.status(401).json({ error: "Unauthorized." });
      return;
    }

    const result = await createReviewForUser(req.user, {
      problemName,
      problemDifficulty,
      language,
      code,
      problemDescription: problemDescription ?? "",
    });

    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function getHistory(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized." });
      return;
    }

    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(
      50,
      parseInt(String(req.query.limit || "10"), 10) || 10
    );
    const skip = (page - 1) * limit;

    const [reviews, total] = await Promise.all([
      Review.find({ userId: req.user._id })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .select(
          "problemName problemDifficulty language review.overallScore review.timeComplexity createdAt"
        )
        .lean(),
      Review.countDocuments({ userId: req.user._id }),
    ]);

    res.json({
      reviews,
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  } catch (error) {
    next(error);
  }
}

export async function getReviewById(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized." });
      return;
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ error: "Invalid review ID." });
      return;
    }

    const review = await Review.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).lean();

    if (!review) {
      res.status(404).json({ error: "Review not found." });
      return;
    }

    res.json(review);
  } catch (error) {
    next(error);
  }
}

export async function deleteReviewById(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: "Unauthorized." });
      return;
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      res.status(400).json({ error: "Invalid review ID." });
      return;
    }

    const deleted = await Review.findOneAndDelete({
      _id: req.params.id,
      userId: req.user._id,
    });

    if (!deleted) {
      res.status(404).json({ error: "Review not found." });
      return;
    }

    res.json({ message: "Review deleted." });
  } catch (error) {
    next(error);
  }
}

