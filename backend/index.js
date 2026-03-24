"use strict";

require("dotenv").config({ path: ".env" });
require("dotenv").config({ path: ".env.local", override: true });

const providerFromEnv = String(process.env.LLM_PROVIDER || "").trim().toLowerCase();
const hasGroqKey = Boolean(process.env.GROQ_API_KEY?.trim());
const llmProvider = providerFromEnv || (hasGroqKey ? "groq" : "openai");

const rawTemp = Number(process.env.LLM_TEMPERATURE ?? 0.3);
const rawMaxTokens = parseInt(process.env.LLM_MAX_TOKENS ?? "2000", 10);
const llmTemperature = Number.isFinite(rawTemp) ? rawTemp : 0.3;
const llmMaxTokens = Number.isFinite(rawMaxTokens) ? rawMaxTokens : 2000;

const llmApiKey = llmProvider === "groq"
  ? process.env.GROQ_API_KEY?.trim()
  : process.env.OPENAI_API_KEY?.trim();
const llmModel = llmProvider === "groq"
  ? (process.env.GROQ_MODEL?.trim() || process.env.LLM_MODEL?.trim() || "llama-3.3-70b-versatile")
  : (process.env.OPENAI_MODEL?.trim() || process.env.LLM_MODEL?.trim() || "gpt-4o");
const llmBaseUrl = llmProvider === "groq"
  ? (process.env.GROQ_BASE_URL?.trim() || "https://api.groq.com/openai/v1")
  : (process.env.OPENAI_BASE_URL?.trim() || null);

const config = {
  // Server
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",

  // MongoDB
  mongoUri: process.env.MONGODB_URI || "mongodb://localhost:27017/leetcode-reviewer",

  // LLM provider (Groq or OpenAI)
  llm: {
    provider: llmProvider,
    apiKey: llmApiKey,
    baseUrl: llmBaseUrl,
    model: llmModel,
    temperature: llmTemperature,
    maxTokens: llmMaxTokens,
    useJsonMode: process.env.LLM_JSON_MODE !== "false",
  },

  // Backward-compatible OpenAI shape used by existing modules.
  openAiKey: llmApiKey,
  openAi: {
    model: llmModel,
    temperature: llmTemperature,
    maxTokens: llmMaxTokens,
  },

  // Supabase
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,

  // Stripe
  stripeSecretKey: process.env.STRIPE_SECRET_KEY,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
  stripeProPriceId: process.env.STRIPE_PRO_PRICE_ID,
  stripePremiumPriceId: process.env.STRIPE_PREMIUM_PRICE_ID,

  // Rate limiter
  rateLimit: {
    windowMs: 15 * 60 * 1000,
    max: 30,
  },
};

const llmKeyName = llmProvider === "groq" ? "GROQ_API_KEY" : "OPENAI_API_KEY";

const required = [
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

// Helpful guard: GitHub tokens cannot be used as LLM API keys.
if (config.llm.apiKey.startsWith("github_")) {
  console.error(
    `ERROR: ${llmKeyName} looks like a GitHub token (github_*).\n` +
    `Set ${llmKeyName} to a valid ${llmProvider === "groq" ? "Groq" : "OpenAI"} key.`
  );
  process.exit(1);
}

module.exports = config;
