import React, { useEffect, useRef } from "react";

interface ScoreGaugeProps {
  score: number; // 0-10
}

const CIRC = 2 * Math.PI * 40;

function scoreColor(score: number): string {
  if (score >= 8) return "#3dffa0";
  if (score >= 6) return "#ffb547";
  return "#ff5e5e";
}

export default function ScoreGauge({ score }: ScoreGaugeProps): React.ReactElement {
  const arcRef = useRef<SVGCircleElement>(null);
  const numRef = useRef<SVGTextElement>(null);

  useEffect(() => {
    if (!arcRef.current || !numRef.current) return;
    const dash = CIRC * (score / 10);
    const color = scoreColor(score);
    arcRef.current.setAttribute("stroke", color);
    arcRef.current.setAttribute("stroke-dasharray", `${dash} ${CIRC - dash}`);
    numRef.current.setAttribute("fill", color);
    numRef.current.textContent = score.toFixed(1);
  }, [score]);

  return (
    <svg width="100" height="100" viewBox="0 0 100 100">
      <circle
        cx="50"
        cy="50"
        r="40"
        fill="none"
        stroke="rgba(255,255,255,0.06)"
        strokeWidth="8"
      />
      <circle
        ref={arcRef}
        cx="50"
        cy="50"
        r="40"
        fill="none"
        stroke="#ffb547"
        strokeWidth="8"
        strokeDasharray="0 251.3"
        strokeDashoffset="62.8"
        strokeLinecap="round"
        style={{ transition: "stroke-dasharray 1.1s cubic-bezier(.4,0,.2,1)" }}
      />
      <text
        ref={numRef}
        x="50"
        y="47"
        textAnchor="middle"
        fill="#ffb547"
        fontSize="18"
        fontWeight="700"
        fontFamily="JetBrains Mono, monospace"
      >
        -
      </text>
      <text
        x="50"
        y="61"
        textAnchor="middle"
        fill="#4e7060"
        fontSize="9"
        fontFamily="JetBrains Mono, monospace"
      >
        /10
      </text>
    </svg>
  );
}
