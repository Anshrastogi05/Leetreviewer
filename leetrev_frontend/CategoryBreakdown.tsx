import React from "react";
import { CATEGORY_ORDER, CAT_COLORS, CAT_LABELS } from "./constants";
import type { ReviewCategories } from "./types";

interface CategoryBreakdownProps {
  categories: Partial<ReviewCategories>;
}

export default function CategoryBreakdown({
  categories,
}: CategoryBreakdownProps): React.ReactElement {
  return (
    <div className="section">
      <div className="sec-title blue">
        <div style={{ width: 18, height: 1, background: "#5eb8ff" }} />
        CATEGORIES
        <div className="sec-line" style={{ background: "rgba(94,184,255,0.18)" }} />
      </div>

      {CATEGORY_ORDER.map((key) => {
        const val   = categories[key] ?? 0;
        const color = CAT_COLORS[key];
        return (
          <div className="cat-row" key={key}>
            <div className="cat-header">
              <span className="cat-name">{CAT_LABELS[key]}</span>
              <span className="cat-score" style={{ color }}>{val}/10</span>
            </div>
            <div className="cat-track">
              <div
                className="cat-fill"
                style={{ width: `${val * 10}%`, background: color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

