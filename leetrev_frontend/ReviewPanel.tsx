import React, { useState } from "react";
import ReviewTab from "./ReviewTab";
import OptimizedTab from "./OptimizedTab";
import type { Review } from "./types";

type Tab = "review" | "optimized";

interface ReviewPanelProps {
  review: Review | null;
}

export default function ReviewPanel({
  review,
}: ReviewPanelProps): React.ReactElement {
  const [activeTab, setActiveTab] = useState<Tab>("review");

  return (
    <div className="lr-right">
      {!review ? (
        <div className="empty-state">
          <div className="empty-emoji">AI</div>
          <p className="empty-text">
            Submit your solution to get
            <br />
            an AI-powered review
          </p>
          <p className="empty-sub">AI Review {"\u00B7"} Complexity {"\u00B7"} Optimized Code</p>
        </div>
      ) : (
        <div className="review-container">
          <div className="tab-bar">
            <button
              type="button"
              className={`tab-btn ${activeTab === "review" ? "active" : ""}`}
              onClick={() => setActiveTab("review")}
            >
              Review
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === "optimized" ? "active" : ""}`}
              onClick={() => setActiveTab("optimized")}
            >
              Optimized Code
            </button>
          </div>

          {activeTab === "review" ? (
            <ReviewTab review={review} />
          ) : (
            <OptimizedTab
              optimizedCode={review.optimizedCode}
              optimizationNotes={review.optimizationNotes}
            />
          )}
        </div>
      )}
    </div>
  );
}
