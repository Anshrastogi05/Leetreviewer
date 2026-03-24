"use strict";

const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    // Auth / ownership
    userId:         { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    supabaseUserId: { type: String, index: true },

    // Problem metadata
    problemName: {
      type:     String,
      required: true,
      trim:     true,
    },
    problemDifficulty: {
      type:     String,
      enum:     ["Easy", "Medium", "Hard"],
      required: true,
    },
    language: {
      type:     String,
      required: true,
      enum:     ["javascript", "typescript", "python", "java", "cpp", "c", "go", "rust"],
    },
    code: { type: String, required: true },

    // GPT-4o structured output
    review: {
      overallScore:      { type: Number, min: 0, max: 10 },
      timeComplexity:    String,
      spaceComplexity:   String,
      summary:           String,
      strengths:         [String],
      improvements:      [String],
      optimizedCode:     String,
      optimizationNotes: String,
      categories: {
        correctness: Number,
        efficiency:  Number,
        readability: Number,
        edgeCases:   Number,
      },
    },

    tokensUsed: { type: Number, default: 0 },
  },
  { timestamps: true }
);

reviewSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Review", reviewSchema);
