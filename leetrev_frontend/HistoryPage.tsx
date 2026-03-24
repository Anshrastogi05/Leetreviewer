import React from "react";
import HistoryPanel from "./HistoryPanel";
import type { HistoryItem } from "./types";

interface HistoryPageProps {
  history: HistoryItem[];
  onOpenItem: (item: HistoryItem) => void;
}

export default function HistoryPage({
  history,
  onOpenItem,
}: HistoryPageProps): React.ReactElement {
  return (
    <section className="history-page">
      <div className="history-page-head">
        <div className="history-page-title">Review History</div>
        <div className="history-page-sub">
          Click any item to load its review back into the workspace.
        </div>
      </div>

      <HistoryPanel history={history} onLoad={onOpenItem} />
    </section>
  );
}
