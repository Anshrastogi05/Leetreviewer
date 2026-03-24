import React from "react";
import { LANG_EXT, DIFF_COLOR } from "./constants";
import type { HistoryItem } from "./types";

interface HistoryPanelProps {
  history: HistoryItem[];
  onLoad:  (item: HistoryItem) => void;
}

function scoreColor(score: number): string {
  if (score >= 8) return "#3dffa0";
  if (score >= 6) return "#ffb547";
  return "#ff5e5e";
}

export default function HistoryPanel({
  history,
  onLoad,
}: HistoryPanelProps): React.ReactElement {
  return (
    <div className="history-panel">
      <div className="hist-hdr">
        <span className="hist-label">REVIEW HISTORY</span>
        <span className="hist-label">
          {history.length} review{history.length !== 1 ? "s" : ""}
        </span>
      </div>

      {history.length === 0 ? (
        <div className="hist-empty">No reviews yet</div>
      ) : (
        history.map((item) => {
          const ext       = (LANG_EXT[item.language] ?? "js").toUpperCase();
          const diffColor = DIFF_COLOR[item.difficulty] ?? "#9ab8a4";
          const scoreClr  = scoreColor(item.score);

          return (
            <div
              key={item.id}
              className="hist-item"
              onClick={() => onLoad(item)}
            >
              <span className="hist-badge">{ext}</span>
              <div style={{ flex: 1, overflow: "hidden" }}>
                <div className="hist-name">{item.problemName}</div>
                <div className="hist-meta">
                  {item.date} ·{" "}
                  <span style={{ color: diffColor }}>{item.difficulty}</span>
                </div>
              </div>
              <span className="hist-score" style={{ color: scoreClr }}>
                {item.score.toFixed(1)}
              </span>
            </div>
          );
        })
      )}
    </div>
  );
}

