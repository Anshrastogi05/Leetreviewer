// ── Language & Difficulty ─────────────────────────────────────

export type Language =
  | "javascript"
  | "typescript"
  | "python"
  | "java"
  | "cpp"
  | "c"
  | "go"
  | "rust";

export type Difficulty = "Easy" | "Medium" | "Hard";

export type ToastType = "error" | "success";

// ── Review data ───────────────────────────────────────────────

export interface ReviewCategories {
  correctness: number;
  efficiency:  number;
  readability: number;
  edgeCases:   number;
}

export interface Review {
  overallScore:      number;
  timeComplexity:    string;
  spaceComplexity:   string;
  summary:           string;
  strengths:         string[];
  improvements:      string[];
  categories:        ReviewCategories;
  optimizedCode:     string;
  optimizationNotes: string;
}

// ── API payloads ──────────────────────────────────────────────

export interface SubmitReviewPayload {
  problemName:        string;
  problemDifficulty:  Difficulty;
  language:           Language;
  code:               string;
  problemDescription: string;
}

export interface SubmitReviewResponse {
  id?:        string;
  _id?:       string;
  review:     Review;
  tokensUsed: number;
  durationMs: number;
  usage?: {
    reviewsToday: number;
    limit:        number | null;
  };
}

export interface ApiReviewRecord {
  _id:               string;
  problemName:       string;
  problemDifficulty: Difficulty;
  language:          Language;
  code:              string;
  review:            Review;
  createdAt:         string;
}

export interface HistoryResponse {
  reviews: ApiReviewRecord[];
  total?: number;
  page?: number;
  pages?: number;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

// ── Local history item (normalised from API) ──────────────────

export interface HistoryItem {
  id:          string | number;
  problemName: string;
  difficulty:  Difficulty;
  language:    Language;
  score:       number;
  date:        string;
  review:      Review;
}

// ── Toast state ───────────────────────────────────────────────

export interface ToastState {
  message: string;
  type:    ToastType;
  visible: boolean;
}
