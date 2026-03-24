import dotenv from "dotenv";
import type { AppConfig } from "../types";

dotenv.config({ path: ".env" });
dotenv.config({ path: ".env.local", override: true });

function env(key: string): string | undefined {
  return process.env[key]?.trim();
}

const providerFromEnv = String(env("LLM_PROVIDER") || "")
  .trim()
  .toLowerCase();
const hasGroqKey = Boolean(env("GROQ_API_KEY"));
const llmProvider = (providerFromEnv || (hasGroqKey ? "groq" : "openai")) as
  | "groq"
  | "openai";

const rawTemp = Number(process.env.LLM_TEMPERATURE ?? 0.3);
const rawMaxTokens = parseInt(process.env.LLM_MAX_TOKENS ?? "2000", 10);
const llmTemperature = Number.isFinite(rawTemp) ? rawTemp : 0.3;
const llmMaxTokens = Number.isFinite(rawMaxTokens) ? rawMaxTokens : 2000;

const llmApiKey =
  llmProvider === "groq" ? env("GROQ_API_KEY") : env("OPENAI_API_KEY");
const llmModel =
  llmProvider === "groq"
    ? env("GROQ_MODEL") || env("LLM_MODEL") || "llama-3.3-70b-versatile"
    : env("OPENAI_MODEL") || env("LLM_MODEL") || "gpt-4o";
const llmBaseUrl =
  llmProvider === "groq"
    ? env("GROQ_BASE_URL") || "https://api.groq.com/openai/v1"
    : env("OPENAI_BASE_URL") || null;

const config: AppConfig = {
  port: parseInt(process.env.PORT || "", 10) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  frontendUrl: env("FRONTEND_URL") || "http://localhost:5173",
  mongoUri: env("MONGODB_URI") || "mongodb://localhost:27017/leetcode-reviewer",
  llm: {
    provider: llmProvider,
    apiKey: llmApiKey,
    baseUrl: llmBaseUrl,
    model: llmModel,
    temperature: llmTemperature,
    maxTokens: llmMaxTokens,
    useJsonMode: process.env.LLM_JSON_MODE !== "false",
  },
  openAiKey: llmApiKey,
  openAi: {
    model: llmModel,
    temperature: llmTemperature,
    maxTokens: llmMaxTokens,
  },
  supabaseUrl: env("SUPABASE_URL"),
  supabaseServiceRoleKey: env("SUPABASE_SERVICE_ROLE_KEY"),
  stripeSecretKey: env("STRIPE_SECRET_KEY"),
  stripeWebhookSecret: env("STRIPE_WEBHOOK_SECRET"),
  stripeProPriceId: env("STRIPE_PRO_PRICE_ID"),
  stripePremiumPriceId: env("STRIPE_PREMIUM_PRICE_ID"),
  rateLimit: {
    windowMs: 15 * 60 * 1000,
    max: 30,
  },
};

const llmKeyName = llmProvider === "groq" ? "GROQ_API_KEY" : "OPENAI_API_KEY";
const required: [string, string | undefined][] = [
  [llmKeyName, config.llm.apiKey],
  ["SUPABASE_URL", config.supabaseUrl],
  ["SUPABASE_SERVICE_ROLE_KEY", config.supabaseServiceRoleKey],
  ["STRIPE_SECRET_KEY", config.stripeSecretKey],
  ["STRIPE_WEBHOOK_SECRET", config.stripeWebhookSecret],
];

for (const [name, value] of required) {
  if (!value) {
    console.error(`ERROR: ${name} is missing from environment.`);
    process.exit(1);
  }
}

if ((config.supabaseServiceRoleKey || "").startsWith("sb_publishable_")) {
  console.error(
    "ERROR: SUPABASE_SERVICE_ROLE_KEY is set to a publishable key (sb_publishable_*).\n" +
      "Use the secret service role key from Supabase Project Settings > API."
  );
  process.exit(1);
}

if ((config.llm.apiKey || "").startsWith("github_")) {
  console.error(
    `ERROR: ${llmKeyName} looks like a GitHub token (github_*).\n` +
      `Set ${llmKeyName} to a valid ${
        llmProvider === "groq" ? "Groq" : "OpenAI"
      } key.`
  );
  process.exit(1);
}

export default config;
