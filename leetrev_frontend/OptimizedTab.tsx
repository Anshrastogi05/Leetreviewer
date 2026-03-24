import { useEffect, useRef, useState, type ReactElement } from "react";

interface OptimizedTabProps {
  optimizedCode?: string;
  optimizationNotes?: string;
}

export default function OptimizedTab({
  optimizedCode     = "",
  optimizationNotes = "",
}: OptimizedTabProps): ReactElement {
  const [copied, setCopied] = useState(false);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  const scheduleCopiedReset = (): void => {
    if (resetTimerRef.current) {
      clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = setTimeout(() => setCopied(false), 1500);
  };

  const handleCopy = (): void => {
    if (!optimizedCode || typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      return;
    }

    void navigator.clipboard.writeText(optimizedCode).then(() => {
      setCopied(true);
      scheduleCopiedReset();
    }).catch(() => {
      setCopied(false);
    });
  };

  return (
    <div className="review-body">
      {/* What changed */}
      <div className="section">
        <div className="sec-title blue">
          <div style={{ width: 18, height: 1, background: "#5eb8ff" }} />
          WHAT CHANGED
          <div className="sec-line" style={{ background: "rgba(94,184,255,0.18)" }} />
        </div>
        <div className="opt-notes-box">
          {optimizationNotes || "No notes provided."}
        </div>
      </div>

      {/* Optimized code */}
      <div className="section">
        <div className="sec-title">
          <div style={{ width: 18, height: 1, background: "#3dffa0" }} />
          OPTIMIZED CODE
          <div className="sec-line" />
        </div>
        <pre className="opt-code">
          {optimizedCode || "No optimized code provided."}
        </pre>
        <button className="copy-btn" type="button" onClick={handleCopy} disabled={!optimizedCode}>
          {copied ? "Copied!" : "Copy Code"}
        </button>
      </div>
    </div>
  );
}
