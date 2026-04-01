import React, { useEffect, useState } from "react";
import Header from "./Header";
import EditorPanel from "./EditorPanel";
import ReviewPanel from "./ReviewPanel";
import HistoryPage from "./HistoryPage";
import Toast from "./Toast";
import AuthPage from "./AuthPage";
import ResetPasswordPage from "./ResetPasswordPage";
import { useHealth } from "./useHealth";
import { useToast } from "./useToast";
import { submitReview, fetchHistory, fetchReviewById } from "./api";
import { DEFAULT_CODE } from "./constants";
import { getSupabaseSession, isSupabaseConfigured, supabase } from "./supabase";
import type {
  Review,
  HistoryItem,
  Language,
  Difficulty,
  ApiReviewRecord,
} from "./types";

type ViewMode = "workspace" | "history";
type AuthMode = "signin" | "signup";
const HISTORY_PAGE_SIZE = 50;

interface ExtractedMeta {
  problemName?: string;
  difficulty?: Difficulty;
}

function clampScore(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(10, n));
}

function normaliseReview(raw: Partial<Review> | null | undefined): Review {
  const categories = raw?.categories as
    | Partial<Review["categories"]>
    | undefined;

  return {
    overallScore: clampScore(raw?.overallScore),
    timeComplexity: raw?.timeComplexity ?? "-",
    spaceComplexity: raw?.spaceComplexity ?? "-",
    summary: raw?.summary ?? "",
    strengths: Array.isArray(raw?.strengths) ? raw.strengths : [],
    improvements: Array.isArray(raw?.improvements) ? raw.improvements : [],
    categories: {
      correctness: clampScore(categories?.correctness),
      efficiency: clampScore(categories?.efficiency),
      readability: clampScore(categories?.readability),
      edgeCases: clampScore(categories?.edgeCases),
    },
    optimizedCode: raw?.optimizedCode ?? "",
    optimizationNotes: raw?.optimizationNotes ?? "",
  };
}

function normaliseHistoryItem(item: ApiReviewRecord): HistoryItem {
  const review = normaliseReview(item.review);

  return {
    id: item._id,
    problemName: item.problemName,
    difficulty: item.problemDifficulty,
    language: item.language,
    score: review.overallScore,
    date: new Date(item.createdAt).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    }),
    review,
  };
}

function wordCount(value: string): number {
  return value.split(/\s+/).filter(Boolean).length;
}

function slugToTitle(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => {
      if (word.length <= 2) return word.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ")
    .trim();
}

function normaliseProblemName(raw: string): string {
  return raw
    .replace(/^#+\s*/, "")
    .replace(/^\d+[).:\-\s]+/, "")
    .replace(/^(?:problem\s*name|title)\s*[:\-]\s*/i, "")
    .replace(/\s*[-|]\s*leetcode$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isLikelyCodeLine(line: string): boolean {
  const l = line.trim();
  if (!l) return false;

  if (/([{};]|=>|==|===|!=|<=|>=|\[|\])/u.test(l)) return true;
  if (
    /\b(var|let|const|function|class|def|return|import|from|if|for|while|switch|case|public|private|protected)\b/i.test(
      l,
    )
  ) {
    return true;
  }
  if (/\w+\s*=\s*/.test(l)) return true;
  if (/\w+\(.*\)/.test(l) && /[:;{}]/.test(l)) return true;

  return false;
}

function isLikelyTitleLine(line: string): boolean {
  const clean = normaliseProblemName(line);
  const lower = clean.toLowerCase();

  if (!clean || clean.length < 4 || clean.length > 90) return false;
  if (!/[a-z]/i.test(clean)) return false;
  if (isLikelyCodeLine(clean)) return false;
  if (wordCount(clean) < 2 || wordCount(clean) > 12) return false;

  const blockedStarts = [
    "given ",
    "you are given ",
    "return ",
    "write ",
    "input:",
    "output:",
    "example",
    "constraints",
    "follow up",
    "follow-up",
  ];

  if (blockedStarts.some((prefix) => lower.startsWith(prefix))) return false;
  if (/^(easy|medium|hard)$/i.test(clean)) return false;

  return true;
}

function extractMetaFromText(text: string): ExtractedMeta {
  const t = text.replace(/\r/g, "").trim();
  if (!t) return {};

  const out: ExtractedMeta = {};
  const lines = t
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const diffMatch =
    t.match(
      /(?:^|\n)\s*(?:difficulty\s*[:\-]?\s*)?(easy|medium|hard)\s*(?:$|\n)/i,
    ) ?? t.match(/\[(easy|medium|hard)\]/i);

  if (diffMatch?.[1]) {
    const d = diffMatch[1].toLowerCase();
    out.difficulty = d === "easy" ? "Easy" : d === "hard" ? "Hard" : "Medium";
  }

  const urlMatch =
    t.match(/leetcode\.com\/problems\/([a-z0-9-]+)\//i) ??
    t.match(/leetcode\.com\/problems\/([a-z0-9-]+)/i);

  if (urlMatch?.[1]) {
    const title = slugToTitle(urlMatch[1]);
    if (title) out.problemName = title;
  }

  if (!out.problemName) {
    const labelMatch = t.match(
      /(?:^|\n)\s*(?:problem\s*name|title)\s*[:\-]\s*([^\n]+)/i,
    );
    if (labelMatch?.[1]) {
      const cleaned = normaliseProblemName(labelMatch[1]);
      if (isLikelyTitleLine(cleaned)) out.problemName = cleaned;
    }
  }

  if (!out.problemName) {
    const numbered = t.match(/(?:^|\n)\s*\d+\.\s*([^\n]+)/);
    if (numbered?.[1]) {
      const cleaned = normaliseProblemName(numbered[1]);
      if (isLikelyTitleLine(cleaned)) out.problemName = cleaned;
    }
  }

  if (!out.problemName) {
    const diffLineIndex = lines.findIndex((line) =>
      /^(?:difficulty\s*[:\-]?\s*)?(easy|medium|hard)$/i.test(line),
    );

    if (diffLineIndex > 0) {
      for (
        let i = diffLineIndex - 1;
        i >= Math.max(0, diffLineIndex - 3);
        i -= 1
      ) {
        const cleaned = normaliseProblemName(lines[i]);
        if (isLikelyTitleLine(cleaned)) {
          out.problemName = cleaned;
          break;
        }
      }
    }
  }

  if (!out.problemName) {
    for (const line of lines.slice(0, 10)) {
      const cleaned = normaliseProblemName(line);
      if (isLikelyTitleLine(cleaned)) {
        out.problemName = cleaned;
        break;
      }
    }
  }

  return out;
}

function getAuthModeFromPath(pathname: string): AuthMode | null {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/signin") return "signin";
  if (clean === "/signup") return "signup";
  return null;
}

function isPasswordRecoveryRoute(
  pathname: string,
  search: string,
  hash: string,
): boolean {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/reset-password") return true;

  const searchParams = new URLSearchParams(search);
  if (searchParams.get("type") === "recovery") return true;

  const hashParams = new URLSearchParams(hash.replace(/^#/, ""));
  return hashParams.get("type") === "recovery";
}

export default function App(): React.ReactElement {
  const authMode = getAuthModeFromPath(window.location.pathname);
  const recoveryMode = isPasswordRecoveryRoute(
    window.location.pathname,
    window.location.search,
    window.location.hash,
  );

  if (authMode) return <AuthPage mode={authMode} />;
  if (recoveryMode) return <ResetPasswordPage />;

  const { connected } = useHealth();
  const { toast, showToast } = useToast();

  const [viewMode, setViewMode] = useState<ViewMode>("workspace");

  const [problemName, setProblemName] = useState<string>("Two Sum");
  const [difficulty, setDifficulty] = useState<Difficulty>("Medium");
  const [language, setLanguage] = useState<Language>("javascript");
  const [code, setCode] = useState<string>(DEFAULT_CODE);
  const [problemDescription, setProblemDescription] = useState<string>(
    "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.",
  );

  const [review, setReview] = useState<Review | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  function clearReviewForDraftChange(): void {
    setReview((prev) => (prev ? null : prev));
  }

  function applyAutoMetaFromText(text: string): void {
    const meta = extractMetaFromText(text);

    if (meta.difficulty && meta.difficulty !== difficulty) {
      setDifficulty(meta.difficulty);
    }
  }

  function handleProblemNameChange(value: string): void {
    setProblemName(value);
    clearReviewForDraftChange();
  }

  function handleDifficultyChange(value: Difficulty): void {
    setDifficulty(value);
    clearReviewForDraftChange();
  }

  function handleLanguageChange(value: Language): void {
    setLanguage(value);
    clearReviewForDraftChange();
  }

  function handleCodeChange(value: string): void {
    setCode(value);
    clearReviewForDraftChange();
    applyAutoMetaFromText(value);
  }

  function handleProblemDescriptionChange(value: string): void {
    setProblemDescription(value);
    clearReviewForDraftChange();
    applyAutoMetaFromText(value);
  }

  useEffect(() => {
    let active = true;

    async function loadHistoryForSignedInUser(): Promise<void> {
      if (!isSupabaseConfigured()) {
        if (!active) return;
        setHistory([]);
        return;
      }

      try {
        const session = await getSupabaseSession();
        if (!active) return;

        if (!session) {
          setHistory([]);
          setReview(null);
          setViewMode((prev) => (prev === "history" ? "workspace" : prev));
          return;
        }

        const { reviews } = await fetchHistory(HISTORY_PAGE_SIZE);
        if (!active) return;
        setHistory(reviews.map(normaliseHistoryItem));
      } catch {
        if (!active) return;
        setHistory([]);
      }
    }

    void loadHistoryForSignedInUser();

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!active) return;

        if (!session) {
          setHistory([]);
          setReview(null);
          setViewMode((prev) => (prev === "history" ? "workspace" : prev));
          return;
        }

        void fetchHistory(HISTORY_PAGE_SIZE)
          .then(({ reviews }) => {
            if (!active) return;
            setHistory(reviews.map(normaliseHistoryItem));
          })
          .catch(() => {
            if (!active) return;
            setHistory([]);
          });
      },
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(): Promise<void> {
    if (!problemName.trim()) {
      showToast("Please enter a problem name");
      return;
    }

    if (!code.trim()) {
      showToast("Please paste your code first");
      return;
    }

    setReview(null);
    setLoading(true);

    try {
      const data = await submitReview({
        problemName: problemName.trim(),
        problemDifficulty: difficulty,
        language,
        code,
        problemDescription: problemDescription.trim(),
      });

      const nextReview = normaliseReview(data.review);
      setReview(nextReview);
      setViewMode("workspace");

      const entry: HistoryItem = {
        id: data.id ?? data._id ?? Date.now(),
        problemName: problemName.trim(),
        difficulty,
        language,
        score: nextReview.overallScore,
        date: new Date().toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        review: nextReview,
      };

      setHistory((prev) => [entry, ...prev].slice(0, HISTORY_PAGE_SIZE));
      showToast(
        `Review complete - score ${nextReview.overallScore.toFixed(1)}/10`,
        "success",
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function loadHistoryItem(item: HistoryItem): Promise<void> {
    setLoading(true);

    try {
      if (typeof item.id === "string") {
        const record = await fetchReviewById(item.id);
        const review = normaliseReview(record.review);

        setProblemName(record.problemName);
        setDifficulty(record.problemDifficulty);
        setLanguage(record.language);
        setCode(record.code);
        setReview(review);
        setViewMode("workspace");

        setHistory((prev) =>
          prev.map((entry) =>
            entry.id === item.id
              ? {
                  ...entry,
                  problemName: record.problemName,
                  difficulty: record.problemDifficulty,
                  language: record.language,
                  score: review.overallScore,
                  review,
                }
              : entry,
          ),
        );
        return;
      }

      throw new Error("History item has no persisted review id.");
    } catch {
      setProblemName(item.problemName);
      setDifficulty(item.difficulty);
      setLanguage(item.language);
      setReview(normaliseReview(item.review));
      setViewMode("workspace");
      showToast("Could not fetch full review. Showing saved history preview.");
    } finally {
      setLoading(false);
    }
  }

  function handleLoadHistory(item: HistoryItem): void {
    void loadHistoryItem(item);
  }

  return (
    <>
      {loading && (
        <div className="loading-overlay">
          <span className="spinner" style={{ fontSize: 24, color: "#3dffa0" }}>
            {"\u25CC"}
          </span>
          <div className="loading-text">ANALYZING WITH AI...</div>
        </div>
      )}

      <Toast
        message={toast.message}
        type={toast.type}
        visible={toast.visible}
      />

      <div className="lr-root">
        <Header
          connected={connected}
          reviewsToday={Math.min(history.length, 50)}
          reviewLimit={50}
          activeView={viewMode}
          onSwitchView={setViewMode}
        />

        {viewMode === "workspace" ? (
          <div className="lr-body">
            <EditorPanel
              problemName={problemName}
              setProblemName={handleProblemNameChange}
              difficulty={difficulty}
              setDifficulty={handleDifficultyChange}
              language={language}
              setLanguage={handleLanguageChange}
              code={code}
              setCode={handleCodeChange}
              problemDescription={problemDescription}
              setProblemDescription={handleProblemDescriptionChange}
              loading={loading}
              onSubmit={handleSubmit}
            />

            <ReviewPanel review={review} />
          </div>
        ) : (
          <div className="lr-body">
            <HistoryPage history={history} onOpenItem={handleLoadHistory} />
          </div>
        )}
      </div>
    </>
  );
}
