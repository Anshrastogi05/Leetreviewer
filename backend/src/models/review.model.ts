import { model, Schema, type HydratedDocument } from "mongoose";
import type { ProblemDifficulty, ProblemLanguage, ReviewResult } from "../types";

export interface IReview {
  userId: Schema.Types.ObjectId;
  supabaseUserId: string;
  problemName: string;
  problemDifficulty: ProblemDifficulty;
  language: ProblemLanguage;
  code: string;
  review: ReviewResult;
  tokensUsed: number;
  createdAt: Date;
  updatedAt: Date;
}

export type ReviewDocument = HydratedDocument<IReview>;

const reviewSchema = new Schema<IReview>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    supabaseUserId: { type: String, index: true, required: true },
    problemName: { type: String, required: true, trim: true },
    problemDifficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard"],
      required: true,
    },
    language: {
      type: String,
      required: true,
      enum: ["javascript", "typescript", "python", "java", "cpp", "c", "go", "rust"],
    },
    code: { type: String, required: true },
    review: {
      overallScore: { type: Number, min: 0, max: 10 },
      timeComplexity: String,
      spaceComplexity: String,
      summary: String,
      strengths: [String],
      improvements: [String],
      optimizedCode: String,
      optimizationNotes: String,
      categories: {
        correctness: Number,
        efficiency: Number,
        readability: Number,
        edgeCases: Number,
      },
    },
    tokensUsed: { type: Number, default: 0 },
  },
  { timestamps: true }
);

reviewSchema.index({ userId: 1, createdAt: -1 });

const Review = model<IReview>("Review", reviewSchema);
export default Review;

