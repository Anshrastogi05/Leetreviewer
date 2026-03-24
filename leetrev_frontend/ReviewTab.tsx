import React from "react";
import ScoreGauge from "./ScoreGauge";
import CategoryBreakdown from "./CategoryBreakdown";
import type { Review } from "./types";

interface ReviewTabProps {
  review: Review;
}

export default function ReviewTab({ review }: ReviewTabProps): React.ReactElement {
  const {
    overallScore = 0,
    timeComplexity = "-",
    spaceComplexity = "-",
    summary = "",
    strengths = [],
    improvements = [],
    categories,
  } = review;

  return (
    <div className="review-body">
      <div className="score-row">
        <ScoreGauge score={overallScore} />
        <div className="complexity-tags">
          <span className="ctag time">{"\u23F1"} {timeComplexity}</span>
          <span className="ctag space">{"\u{1F4E6}"} {spaceComplexity}</span>
          <p className="summary">{summary}</p>
        </div>
      </div>

      <CategoryBreakdown categories={categories} />

      <div className="section">
        <div className="sec-title">
          <div style={{ width: 18, height: 1, background: "#3dffa0" }} />
          STRENGTHS
          <div className="sec-line" />
        </div>
        {strengths.map((text, i) => (
          <div className="check-item" key={i}>
            <span className="check-icon" style={{ color: "#3dffa0" }}>
              {"\u2713"}
            </span>
            <span className="check-text">{text}</span>
          </div>
        ))}
      </div>

      <div className="section">
        <div className="sec-title amber">
          <div style={{ width: 18, height: 1, background: "#ffb547" }} />
          IMPROVEMENTS
          <div className="sec-line amber" />
        </div>
        {improvements.map((text, i) => (
          <div className="check-item" key={i}>
            <span className="check-icon" style={{ color: "#ffb547" }}>
              {"\u2192"}
            </span>
            <span className="check-text">{text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
