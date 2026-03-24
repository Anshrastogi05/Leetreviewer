import { Router } from "express";
import {
  deleteReviewById,
  getHistory,
  getReviewById,
  submitReview,
} from "../controllers/review.controller";
import { requireAuth } from "../middleware/auth.middleware";
import { checkQuota } from "../middleware/quota.middleware";
import { reviewLimiter } from "../middleware/rateLimiter.middleware";

const reviewRouter = Router();

reviewRouter.post("/", reviewLimiter, requireAuth, checkQuota, submitReview);
reviewRouter.get("/history", requireAuth, getHistory);
reviewRouter.get("/:id", requireAuth, getReviewById);
reviewRouter.delete("/:id", requireAuth, deleteReviewById);

export default reviewRouter;

