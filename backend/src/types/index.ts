import type { Request } from "express";

export type ProblemDifficulty = "Easy" | "Medium" | "Hard";

export type ProblemLanguage =
  | "javascript"
  | "typescript"
  | "python"
  | "java"
  | "cpp"
  | "c"
  | "go"
  | "rust";

export interface ReviewCategories {
  correctness: number;
  efficiency: number;
  readability: number;
  edgeCases: number;
}

export interface ReviewResult {
  overallScore: number;
  timeComplexity: string;
  spaceComplexity: string;
  summary: string;
  strengths: string[];
  improvements: string[];
  categories: ReviewCategories;
  optimizedCode: string;
  optimizationNotes: string;
}

export interface ReviewRequestBody {
  problemName: string;
  problemDifficulty: ProblemDifficulty;
  language: ProblemLanguage;
  code: string;
  problemDescription?: string;
}

export interface LlmConfig {
  provider: "groq" | "openai";
  apiKey?: string;
  baseUrl: string | null;
  model: string;
  temperature: number;
  maxTokens: number;
  useJsonMode: boolean;
}

export interface AppConfig {
  port: number;
  nodeEnv: string;
  frontendUrl: string;
  mongoUri: string;
  llm: LlmConfig;
  openAiKey?: string;
  openAi: {
    model: string;
    temperature: number;
    maxTokens: number;
  };
  supabaseUrl?: string;
  supabaseServiceRoleKey?: string;
  stripeSecretKey?: string;
  stripeWebhookSecret?: string;
  stripeProPriceId?: string;
  stripePremiumPriceId?: string;
  rateLimit: {
    windowMs: number;
    max: number;
  };
}

export interface AuthenticatedUserLike {
  _id: unknown;
  supabaseId: string;
  email: string;
  usage: {
    reviewsToday: number;
    totalReviews: number;
  };
  subscription: {
    plan: string;
    stripeCustomerId: string | null;
    stripeSubscriptionId: string | null;
    currentPeriodEnd: Date | null;
    cancelAtPeriodEnd: boolean;
    status: string;
  };
  save: () => Promise<unknown>;
  getDailyLimit: () => number;
  canReview: () => boolean;
  resetDailyUsageIfNeeded: () => Promise<void>;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUserLike;
  supabaseUser?: {
    id: string;
    email?: string;
    user_metadata?: {
      full_name?: string;
      name?: string;
      avatar_url?: string;
    };
  };
}

