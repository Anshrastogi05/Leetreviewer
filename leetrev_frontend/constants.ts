import type { Language, Difficulty } from "./types";

// ── API ───────────────────────────────────────────────────────
export const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.trim() ?? "";

// ── Language → file extension ─────────────────────────────────
export const LANG_EXT: Record<Language, string> = {
  javascript: "js",
  typescript: "ts",
  python:     "py",
  java:       "java",
  cpp:        "cpp",
  c:          "c",
  go:         "go",
  rust:       "rs",
};

// ── Language picker options ───────────────────────────────────
export const LANGUAGES: { value: Language; label: string }[] = [
  { value: "javascript", label: "JavaScript" },
  { value: "typescript", label: "TypeScript" },
  { value: "python",     label: "Python"     },
  { value: "java",       label: "Java"       },
  { value: "cpp",        label: "C++"        },
  { value: "c",          label: "C"          },
  { value: "go",         label: "Go"         },
  { value: "rust",       label: "Rust"       },
];

// ── Difficulty options ────────────────────────────────────────
export const DIFFICULTIES: Difficulty[] = ["Easy", "Medium", "Hard"];

export const DIFF_COLOR: Record<Difficulty, string> = {
  Easy:   "#3dffa0",
  Medium: "#ffb547",
  Hard:   "#ff5e5e",
};

// ── Category keys ─────────────────────────────────────────────
export type CategoryKey = "correctness" | "efficiency" | "readability" | "edgeCases";

export const CATEGORY_ORDER: CategoryKey[] = [
  "correctness",
  "efficiency",
  "readability",
  "edgeCases",
];

export const CAT_COLORS: Record<CategoryKey, string> = {
  correctness: "#3dffa0",
  efficiency:  "#ff5e5e",
  readability: "#3dffa0",
  edgeCases:   "#ffb547",
};

export const CAT_LABELS: Record<CategoryKey, string> = {
  correctness: "CORRECTNESS",
  efficiency:  "EFFICIENCY",
  readability: "READABILITY",
  edgeCases:   "EDGE CASES",
};

// ── Starter code ──────────────────────────────────────────────
export const DEFAULT_CODE = `// Brute force O(n²) approach
var twoSum = function(nums, target) {
  for (let i = 0; i < nums.length; i++) {
    for (let j = i + 1; j < nums.length; j++) {
      if (nums[i] + nums[j] === target) {
        return [i, j];
      }
    }
  }
  return [];
};`;
