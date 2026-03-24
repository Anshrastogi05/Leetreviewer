import React from "react";
import { LANGUAGES, DIFFICULTIES, LANG_EXT } from "./constants";
import type { Language, Difficulty } from "./types";

interface EditorPanelProps {
  problemName: string;
  setProblemName: (v: string) => void;
  difficulty: Difficulty;
  setDifficulty: (v: Difficulty) => void;
  language: Language;
  setLanguage: (v: Language) => void;
  code: string;
  setCode: (v: string) => void;
  problemDescription: string;
  setProblemDescription: (v: string) => void;
  loading: boolean;
  onSubmit: () => void;
}

export default function EditorPanel({
  problemName,
  setProblemName,
  difficulty,
  setDifficulty,
  language,
  setLanguage,
  code,
  setCode,
  problemDescription,
  setProblemDescription,
  loading,
  onSubmit,
}: EditorPanelProps): React.ReactElement {
  const ext = LANG_EXT[language] ?? "js";

  return (
    <div className="lr-left">
      <div className="lr-meta">
        <div className="lr-field" style={{ flex: 2 }}>
          <div className="lr-label">PROBLEM NAME</div>
          <input
            className="lr-input"
            value={problemName}
            onChange={(e) => setProblemName(e.target.value)}
            placeholder="e.g. Two Sum"
          />
        </div>

        <div className="lr-field" style={{ flex: 0, minWidth: 0 }}>
          <div className="lr-label">DIFFICULTY</div>
          <div className="diff-btns">
            {DIFFICULTIES.map((d) => (
              <button
                key={d}
                type="button"
                className={`diff-btn ${d.toLowerCase()} ${difficulty === d ? "active" : ""}`}
                onClick={() => setDifficulty(d)}
              >
                {d === "Medium" ? "Med" : d}
              </button>
            ))}
          </div>
        </div>

        <div className="lr-field lr-field-compact" style={{ flex: 0, minWidth: 0 }}>
          <div className="lr-label">LANGUAGE</div>
          <select
            className="lang-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value as Language)}
          >
            {LANGUAGES.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="lr-editor-bar">
        <div className="ed-dots">
          {(["#ff5e5e", "#ffb547", "#3dffa0"] as const).map((c) => (
            <div key={c} className="ed-dot" style={{ background: c }} />
          ))}
        </div>
        <span className="ed-filename">solution.{ext}</span>
        <span className="ed-chars">{code.length} chars</span>
      </div>

      <textarea
        className="lr-editor"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        spellCheck={false}
      />

      <div className="lr-desc">
        <div className="lr-label" style={{ marginBottom: 5 }}>
          PROBLEM DESCRIPTION <span style={{ color: "#2a4038" }}>(OPTIONAL)</span>
        </div>
        <textarea
          rows={2}
          value={problemDescription}
          onChange={(e) => setProblemDescription(e.target.value)}
          placeholder="Paste problem description for more accurate feedback..."
        />
      </div>

      <button className="lr-submit" onClick={onSubmit} disabled={loading} type="button">
        {loading ? (
          <>
            <span className="spinner">{"\u25CC"}</span> Analyzing with GPT-4o...
          </>
        ) : (
          <>
            {"\u26A1"} Review My Solution
          </>
        )}
      </button>
    </div>
  );
}
